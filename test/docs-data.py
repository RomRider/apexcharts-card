"""Backdated history for the "Docs screenshots" views (test/views/docs*.yaml).

Writes 7 days of states, straight into the devcontainer's recorder database, for
entities that only exist for the documentation: three room temperatures, the
climate.living_room thermostat (setpoint, current temperature, hvac_action), and
a door, a window and a washing machine with the same changes every day.
Then run test/docs-data.js in the browser, which creates their current states.

Usage: python3 test/docs-data.py [/config/home-assistant_v2.db]
The recorder purges states older than 10 days: run it again before new screenshots.
"""

import json
import random
import sqlite3
import sys
import time

DB = sys.argv[1] if len(sys.argv) > 1 else '/config/home-assistant_v2.db'
STEP = 5 * 60
DAYS = 7

ROOMS = {
    # entity: (friendly name, day setpoint, night setpoint, heater power, seed)
    'sensor.living_room_temperature': ('Living room', 21.0, 18.0, 0.09, 1),
    'sensor.bedroom_temperature': ('Bedroom', 19.0, 17.0, 0.07, 2),
    'sensor.office_temperature': ('Office', 20.5, 16.5, 0.08, 3),
}

DAILY = {
    # entity: (attributes, state until the first change, [(local time, state)])
    'binary_sensor.front_door': ({'device_class': 'door', 'friendly_name': 'Front door'}, 'off', [
        ('07:40', 'on'), ('08:15', 'off'), ('12:10', 'on'), ('12:50', 'off'), ('17:30', 'on'), ('18:20', 'off'),
    ]),
    'binary_sensor.living_room_window': ({'device_class': 'window', 'friendly_name': 'Window'}, 'off', [
        ('06:45', 'on'), ('09:00', 'off'), ('13:30', 'on'), ('16:00', 'off'), ('20:30', 'on'), ('22:15', 'off'),
    ]),
    'sensor.washing_machine': ({'friendly_name': 'Washing machine'}, 'Off', [
        ('09:30', 'Washing'), ('11:30', 'Spinning'), ('12:30', 'Off'),
        ('19:00', 'Washing'), ('21:00', 'Spinning'), ('22:00', 'Off'),
    ]),
}


def outside(t, rnd):
    hour = (t % 86400) / 3600
    return 5 + 4 * max(0.0, 1 - abs(hour - 14) / 7) + rnd


def simulate(day_sp, night_sp, power, seed, start, end):
    """A room heated by a thermostat with a hysteresis: (t, temperature, setpoint, heating)."""
    rng = random.Random(seed)
    temp, heating, walk = night_sp, False, 0.0
    for t in range(start, end, STEP):
        local_hour = time.localtime(t).tm_hour
        setpoint = day_sp if 6 <= local_hour < 22 else night_sp
        walk = max(-2.0, min(2.0, walk + rng.gauss(0, 0.15)))
        if temp < setpoint - 0.3:
            heating = True
        elif temp > setpoint + 0.3:
            heating = False
        sun = 0.03 if 11 <= local_hour < 16 else 0.0
        temp += (power if heating else 0) + sun - 0.004 * (temp - outside(t, walk)) + rng.gauss(0, 0.02)
        yield t, round(temp, 1), setpoint, heating


def main():
    db = sqlite3.connect(DB, timeout=30)
    end = int(time.time()) - 60
    start = end - DAYS * 86400

    def meta_id(entity):
        row = db.execute('select metadata_id from states_meta where entity_id = ?', (entity,)).fetchone()
        if row:
            db.execute('delete from states where metadata_id = ? and last_updated_ts < ?', (row[0], end))
            return row[0]
        return db.execute('insert into states_meta (entity_id) values (?)', (entity,)).lastrowid

    attrs_ids = {}

    def attrs_id(attrs):
        shared = json.dumps(attrs, separators=(',', ':'), ensure_ascii=False)
        if shared not in attrs_ids:
            attrs_ids[shared] = db.execute(
                'insert into state_attributes (hash, shared_attrs) values (?, ?)', (hash(shared) & 0xFFFFFFFF, shared)
            ).lastrowid
        return attrs_ids[shared]

    def insert(metadata_id, state, attributes_id, ts):
        db.execute(
            'insert into states (state, last_updated_ts, attributes_id, origin_idx, metadata_id) values (?, ?, ?, 0, ?)',
            (state, ts, attributes_id, metadata_id),
        )

    count = 0
    for entity, (name, day_sp, night_sp, power, seed) in ROOMS.items():
        sensor = meta_id(entity)
        sensor_attrs = attrs_id({
            'state_class': 'measurement', 'unit_of_measurement': '°C',
            'device_class': 'temperature', 'friendly_name': f'{name} temperature',
        })
        climate = meta_id('climate.living_room') if seed == 1 else None
        last_state, last_climate = None, None
        for t, temp, setpoint, heating in simulate(day_sp, night_sp, power, seed, start, end):
            if temp != last_state:
                insert(sensor, str(temp), sensor_attrs, t)
                last_state = temp
                count += 1
            if climate is not None:
                attrs = {
                    'hvac_modes': ['off', 'heat'], 'min_temp': 7, 'max_temp': 35, 'target_temp_step': 0.5,
                    'current_temperature': temp, 'temperature': setpoint,
                    'hvac_action': 'heating' if heating else 'idle', 'friendly_name': 'Living room',
                    'supported_features': 385,
                }
                if attrs != last_climate:
                    insert(climate, 'heat', attrs_id(attrs), t)
                    last_climate = attrs
                    count += 1
    for entity, (attrs, first, changes) in DAILY.items():
        sensor, attributes = meta_id(entity), attrs_id(attrs)
        insert(sensor, first, attributes, start)
        count += 1
        for day in range(DAYS + 1):
            date = time.strftime('%Y-%m-%d', time.localtime(start + day * 86400))
            for at, state in changes:
                t = time.mktime(time.strptime(f'{date} {at}', '%Y-%m-%d %H:%M'))
                if start < t < end:
                    insert(sensor, state, attributes, t)
                    count += 1
    db.commit()
    print(f'{count} states written from {time.ctime(start)} to {time.ctime(end)}')


main()
