# Collection tools

Build the explorer's data file from the community dataset:

```sh
curl -sLo /tmp/witches.json https://raw.githubusercontent.com/fudgebucket27/TaprootWitchesData/main/witches.json
python3 tools/build_data.py /tmp/witches.json
```

Render self-hosted thumbnails (needs an ord server with recursion, e.g. the home node):

```sh
cd tools && npm install && npx playwright install chromium
ORD=http://<ord-host> node render_thumbs.mjs
cd .. && python3 tools/build_data.py /tmp/witches.json
```

Re-running `build_data.py` after all 3,333 thumbnails exist sets `"thumbs": true`, and the page
switches from Satflow's render CDN to `collection/thumbs/<n>.webp`.
