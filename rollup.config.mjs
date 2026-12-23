import typescript from 'rollup-plugin-typescript2';
import commonjs from '@rollup/plugin-commonjs';
import nodeResolve from '@rollup/plugin-node-resolve';
import { getBabelOutputPlugin } from '@rollup/plugin-babel';
import terser from '@rollup/plugin-terser';
import serve from 'rollup-plugin-serve';
import json from '@rollup/plugin-json';
import privateApexGlobals from './scripts/private-apex-globals.mjs';
import monotoneCurve from './scripts/monotone-curve.mjs';
import slotLanes from './scripts/slot-lanes.mjs';
import radarFit from './scripts/radar-fit.mjs';

// eslint-disable-next-line no-undef
const dev = process.env.ROLLUP_WATCH;

const serveopts = {
  contentBase: ['./dist'],
  host: '0.0.0.0',
  port: 5000,
  allowCrossOrigin: true,
  headers: {
    'Access-Control-Allow-Origin': '*',
  },
};

const plugins = [
  nodeResolve({ browser: true }),
  privateApexGlobals(),
  monotoneCurve(),
  slotLanes(),
  radarFit(),
  commonjs(),
  typescript(),
  json(),
  // Transpile the whole bundle, dependencies included (ApexCharts and Lit ship recent syntax), for every
  // browser that can load the card: it is loaded as a module. Classes stay classes: Lit and custom elements
  // need them.
  getBabelOutputPlugin({
    babelrc: false,
    configFile: false,
    compact: false,
    presets: [
      [
        '@babel/preset-env',
        {
          targets: 'supports es6-module',
          modules: false,
          bugfixes: true,
        },
      ],
    ],
  }),
  // eslint-disable-next-line no-undef
  dev && !process.env.NO_SERVE && serve(serveopts),
  !dev &&
    terser({
      format: {
        comments: false,
        preamble:
          '/*! apexcharts-card (MIT licence). Includes ApexCharts.js, which has its own licence: https://apexcharts.com/license/ */',
      },
      mangle: {
        safari10: true,
      },
    }),
];

export default [
  {
    input: 'src/apexcharts-card.ts',
    output: {
      dir: './dist',
      format: 'es',
      sourcemap: dev ? true : false,
      globals: {
        apexcharts: 'ApexCharts',
      },
    },
    plugins: [...plugins],
    watch: {
      exclude: 'node_modules/**',
    },
  },
];
