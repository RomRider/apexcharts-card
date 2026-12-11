#!/bin/sh

set -e

VERSION=$1
BRANCH=$2

if [ -z "${VERSION}" ]; then
  echo "Version not specified; Exiting."
  exit 1;
fi
if [ -z "${BRANCH}" ]; then
  echo "Branch not specified; Exiting."
  exit 1;
fi

if [ ! "${BRANCH}" = "refs/heads/master" ]; then
  echo "Branch is ${BRANCH}; README.md and docs not updated."
  exit 0;
fi

# The README and the documentation pages
FILES="README.md $(find docs/source -name '*.md')"

sed -i -e "s/NEXT_VERSION/v${VERSION}/g" ${FILES}
sed -i -e "s|https://github.com/RomRider/apexcharts-card/releases/download/.*/apexcharts-card.js|https://github.com/RomRider/apexcharts-card/releases/download/v${VERSION}/apexcharts-card.js|g" ${FILES}
sed -i -e "s|-\surl:\s/local/apexcharts-card.js?v=.*|- url: /local/apexcharts-card.js?v=${VERSION}|g" ${FILES}
