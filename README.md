# B-Town

[Play B-Town](https://btown.no/) in your browser. Buy and upgrade businesses in central Bergen and reach 2 million kroner in as few game days as possible. Prices and earnings are fictional. Progress is stored in the browser for the current domain.

## Local development

Run `python3 -m http.server 8000` in this directory, then open [localhost:8000](http://localhost:8000/). The game loads the map over HTTP.

## Map data

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright) provided the map and business data. The derived database [bergen.json](bergen.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). It covers part of central Bergen and may contain missing or outdated places.
