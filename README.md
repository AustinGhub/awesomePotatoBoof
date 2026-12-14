# Little Booth

A static, mobile-friendly photobooth for GitHub Pages. It captures two photos locally, combines them into a 2 × 3 inch PNG strip, and lets you save or share the image. There is no backend and no upload.

## Run locally

1. Serve this folder over localhost. For example, with Python installed, run `python -m http.server 8000` here and open [http://localhost:8000](http://localhost:8000).
2. Select the countdown and start. Camera access requires HTTPS or localhost; opening `index.html` directly from a `file:` URL will not work reliably.

## Deploy with GitHub Pages

1. Create a GitHub repository and add these files.
2. In the repository’s **Settings → Pages**, select **Deploy from a branch**, then choose the branch and root (`/`) folder containing `index.html`.
3. GitHub Pages serves the site at `https://<username>.github.io/<repository>/`.
4. Open the site on the phone over HTTPS and allow camera access.

## Customize the strip

Edit the `DESIGN` object near the top of `app.js`. It controls the 1200 × 1800 pixel canvas (600 dpi at 2 × 3 inches), paper and ink colors, margins, gap, footer caption, date, and photo fit. Photo windows fill most of the print so faces remain prominent; `photoFit: 'cover'` crops excess edges to fill each window, while `contain` shows the entire captured frame with letterboxing as needed. With `cover`, `photoPositions` sets the crop separately for the top and bottom photo: `x` and `y` range from `0` to `1`, with `0.5` centered. The top photo currently uses `y: 1` to keep more of its lower portion visible. The doodles and tape are drawn in the nearby `drawHeart`, `drawStar`, and `drawTape` functions.

## Compatibility notes

- Current iOS Safari and Android Chrome are the target browsers. Camera access needs HTTPS (GitHub Pages provides it) or localhost, and the browser must grant camera permission.
- Some browsers/device policies do not offer file sharing through Web Share. In that case, **Share** downloads the PNG and **Save strip** is also available.
- Photos and generated strips exist only in the page’s memory/object URLs. Starting over or closing the page releases them. No photo is uploaded or stored permanently.

## Verification

The full flow should be checked on a real HTTPS phone browser because desktop simulation cannot reproduce device camera permission prompts or native share sheets. Check a denied camera permission, two countdown captures, the generated PNG, Save strip, file sharing (or its fallback), and Start over. No automated test harness is included.
