# The Great Tree Hunt: go-live guide

Two parts, about 15 minutes each. After Part A the site works in **demo mode**, which is enough to show the owners. After Part B it saves real photos and settings.

## The files

| File | What it is |
|---|---|
| `index.html`, `app.js`, `styles.css`, `pip.js` | The family hunt app |
| `admin.html`, `admin.js`, `qrcode.js` | The owners' admin panel (at `/admin.html`) |
| `config.js` | The one setting you edit: the backend address |
| `api.js` | Talks to the backend (or runs demo mode) |
| `sw.js`, `manifest.webmanifest`, `icon.svg`, `icon-192.png`, `icon-512.png` | Lets the app work offline and be added to a home screen |
| `Code.gs` | The backend. This goes in Google Apps Script, **not** on GitHub |

## Part A: put the website on GitHub Pages

1. Sign in at github.com and click **New repository**. Name it `tree-hunt`, set it to **Public**, and click **Create repository**.
2. On the new repo page, click **uploading an existing file**. Drag in every file **except `Code.gs` and `SETUP.md`**. Click **Commit changes**.
3. Go to **Settings > Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch **main**, folder **/ (root)**, and click **Save**.
4. Wait a minute or two. The site will be at `https://YOUR-GITHUB-NAME.github.io/tree-hunt/`.
5. Open it on your phone. You'll see a yellow **DEMO MODE** strip. The admin panel is at `.../tree-hunt/admin.html`, and the demo passcode is `tree`.

Demo mode saves everything on that one device only, so it's for showing the owners. Don't open the hunt to families until Part B is done.

## Part B: connect the backend (Google Sheet + Drive)

Do this in the Google account that should own the photos. Ideally that's the farm's account. If it's yours, share the **Great Tree Hunt** Drive folder with the owners afterwards.

1. Go to **sheets.new** and name the sheet **Great Tree Hunt**.
2. Click **Extensions > Apps Script**. Delete the sample code and paste in all of `Code.gs`.
3. On the line `const FIRST_ADMIN_PASSCODE = 'change-me-please';`, replace `change-me-please` with the passcode the owners will use. Click **Save** (the disk icon).
4. In the toolbar's function menu, choose **setup** and click **Run**. Google will ask for permission. Choose your account, click **Advanced**, then **Go to … (unsafe)**, then **Allow**. This is normal for your own script. The log should say *Setup complete*.
5. Click **Deploy > New deployment**. Click the gear icon and pick **Web app**. Set *Execute as* to **Me** and *Who has access* to **Anyone**. Click **Deploy** and copy the **Web app URL**, which ends in `/exec`.
6. Back on GitHub, open `config.js` and click the pencil icon. Paste the URL between the quotes: `API_URL: "https://script.google.com/macros/s/…/exec",`. Click **Commit changes**.
7. Wait a minute, then open `admin.html` and sign in with your new passcode. The demo strip is gone, and you're live.

**Where things are kept:**
- **Photos:** Google Drive, in the **Great Tree Hunt** folder. That folder has two subfolders: *OK to post publicly* and *owners only*.
- **Consent:** every photo's row in the **Photos** tab of the sheet records the family's consent choice. Each file's Drive description also records it.
- **Landmark photos:** the *Landmark photos* folder inside **Great Tree Hunt**.
- **Settings:** the **Settings** tab of the sheet. Edit them in the admin panel, not in the sheet.

**To change the passcode later:** in Apps Script, open the `changePasscode` function, type the new passcode, choose `changePasscode` in the function menu, and click Run.

**If you ever change `Code.gs`:** go to **Deploy > Manage deployments**, click the pencil, set *Version* to **New version**, and click **Deploy**. This keeps the same URL.

## Before opening on Saturday

- [ ] **Admin > Landmarks:** replace the 4 SAMPLE landmarks with real spots, or delete them.
- [ ] **Admin > Settings & logo:** set the prize (it's *a candy cane* for now) and upload the logo once there is one.
- [ ] Look over **Admin > Challenges** and turn off anything that doesn't fit the farm.
- [ ] **Admin > QR signs:** print the signs **from the live site** so the codes point to the right address. Post the start sign at the gate, the second one by the fire, and hide the golden pinecone sign somewhere fun.
- [ ] Test on one iPhone and one Android phone. Start a crew, say yes to sharing, finish 6 challenges, and check that the photos appear in **Admin > Photos**.
- [ ] Brief the checkout staff: a family that shows a **Certified Tree Hunter** certificate gets the prize.

## Optional: your own web address

To use an address like `hunt.spademantreefarm.com`, add it under **Settings > Pages > Custom domain**. Then, wherever the farm's domain is managed, add a **CNAME** record that points `hunt` to `YOUR-GITHUB-NAME.github.io`. Print the QR signs after this change.
