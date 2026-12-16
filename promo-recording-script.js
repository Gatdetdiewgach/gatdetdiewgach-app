const outputPath =
  'C:/Users/hp/.copilot/session-state/378b376b-727e-46b7-982e-08f2d1ed679c/groups-meeting-promo.webm';

await page.setViewportSize({ width: 1280, height: 720 });
await page.getByText('Welcome to Groups Meeting', { exact: true }).waitFor({
  state: 'visible',
});

const pageCheck = await page.evaluate(() => ({
  visible: document.visibilityState === 'visible',
  signedInText: document.body.innerText.includes('Signed in as'),
}));
if (!pageCheck.visible || pageCheck.signedInText) {
  throw new Error('The recording page is not public and ready.');
}

const profilePhoto = page.locator('img[alt="Your profile photo"]');
if (await profilePhoto.count()) {
  await profilePhoto.evaluate((image) => {
    image.style.visibility = 'hidden';
  });
}

await page.evaluate(() => {
  const caption = document.createElement('div');
  caption.id = 'promo-caption';
  caption.style.cssText = [
    'position:fixed',
    'z-index:2147483647',
    'left:18px',
    'right:18px',
    'bottom:22px',
    'padding:14px 18px',
    'border:1px solid #3b82f6',
    'border-radius:14px',
    'background:rgba(15,23,42,0.96)',
    'color:#ffffff',
    'font:600 24px/1.35 system-ui,sans-serif',
    'text-align:center',
    'box-shadow:0 8px 26px rgba(0,0,0,0.35)',
  ].join(';');
  document.body.appendChild(caption);
});

const setCaption = async (text) => {
  await page.evaluate((value) => {
    const caption = document.getElementById('promo-caption');
    if (!caption) {
      throw new Error('Promo caption overlay was lost.');
    }
    caption.textContent = value;
  }, text);
};

const viewport = await page.evaluate(() => ({
  width: innerWidth,
  height: innerHeight,
}));
const even = (value) => Math.max(2, Math.floor(value / 2) * 2);
const scale = Math.min(1, 1280 / viewport.width);

await page.screencast.start({
  path: outputPath,
  size: {
    width: even(viewport.width * scale),
    height: even(viewport.height * scale),
  },
});

try {
  await page.screencast.showActions();
  await page.screencast.showChapter('Groups Meeting');
  await setCaption('Bring your church or university community together.');
  await page.waitForTimeout(3500);

  await page.screencast.showChapter('Connect');
  await setCaption('Create a group or join with a code.');
  await page.waitForTimeout(3000);

  await setCaption('Chat, plan meetings, and set reminders.');
  await page.waitForTimeout(3500);

  await setCaption('See who is online and join group audio or video calls.');
  await page.waitForTimeout(3500);

  await setCaption(
    'Optional AI photo videos: use photos only with permission. Runway setup and credits are required.'
  );
  await page.waitForTimeout(4000);

  await page.screencast.showChapter('Get started');
  await setCaption('Sign in or create an account to get started.');
  await page.getByRole('button', { name: 'Continue to sign in' }).click();
  if (!(await page.getByText('Sign In', { exact: true }).first().isVisible())) {
    throw new Error('The real sign-in screen did not appear.');
  }
  await page.waitForTimeout(2500);

  await page.getByText('Need an account? Sign up', { exact: true }).click();
  if (
    !(await page.getByText('Create Account', { exact: true }).first().isVisible())
  ) {
    throw new Error('The real account creation screen did not appear.');
  }
  await setCaption('Download Groups Meeting for Android — link in this post.');
  await page.screencast.showChapter('Download');
  await page.waitForTimeout(4500);
} finally {
  await page.screencast.stop();
}
