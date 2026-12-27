#!/bin/sh
# Copies the site to demo/ with the in-browser data layer added
cd "$(dirname "$0")/.." && rm -rf demo && cp -r public demo && cp tools/demo.js bot.js demo/ && cp tools/demo-img/*.webp demo/img/ && sed -i 's|<script src="i18n.js">|<script src="bot.js"></script>\n<script src="demo.js"></script>\n&|' demo/index.html
