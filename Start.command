#!/bin/bash
cd "$(dirname "$0")" || exit 1
if [ -f ./NeoHand.html ]; then
  /usr/bin/open ./NeoHand.html
else
  /usr/bin/open ./index.html
fi
