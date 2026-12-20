# ArcanDL Render Gallery

[Gallery](https://czekoladek2334.github.io/render-gallery/) · [Studio](https://render-gallery.render-gallery.workers.dev/)

GitHub Pages serves `docs/`. Cloudflare Workers serves Studio and the API. D1 stores titles, dates and visibility. R2 holds the media, thumbnails and optional banner crops in a private bucket.

## Managing the gallery

Sign in to Studio with the owner key. Uploads start as drafts. Select drafts to publish a group, or open a card to edit the title, date and visibility. The default date comes from the file's modification time. You can make a published work private again. Anyone who saved a public file will still have their copy.

Choose **Gallery banner** to upload artwork or open a library image and choose **Use as banner**. Adjust the desktop and phone crops and confirm **Publish banner**. The crops are public independently of the original's visibility. Restore the character cards to remove the custom banner.

## Development

Use Node 24 and `npm ci`. Copy `wrangler.example.jsonc` to `wrangler.jsonc` and enter your own resource names and D1 ID. Run `npm test` for the local API test. Initialize the local database with `npx wrangler d1 execute render-gallery --local --file=schema.sql`. Use a separate test key in `.dev.vars` and run `npm run dev`. For a private local frontend test, point the API URLs in a local copy of the gallery and banner scripts at the local Worker.

GitHub Pages uses the main branch and the docs folder. Deploy Worker changes separately with `npm run deploy`. Manage the production key with `npx wrangler secret put OWNER_KEY`. Never commit credentials or library media. Keep the bucket's public URL disabled.

Outfit is distributed under the SIL Open Font License. See the included font license. Character artwork belongs to its respective owners.


## Character cards

In Studio choose **Portrait cards** and select a slot. Use **From renders** or **Upload image** to choose a photo, then adjust the crop, label and card color. Saving publishes the square crop when cards are active. A custom full-width banner hides saved portraits until you restore the cards. The two middle cards appear on phones. Each slot can be restored separately.
