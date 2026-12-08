import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
  type WebSocketRoute,
} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const signedOut = { cookies: [], origins: [] };
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const unique = (label: string) => `${label} ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const composer = (page: Page) => page.getByRole('textbox', { name: 'Message', exact: true });
const messageList = (page: Page) => page.getByRole('list', { name: 'Messages' });
const liveRegion = (page: Page) => page.locator('[aria-live="polite"]'); // strict: fails if there are two

async function waitForHub(page: Page) {
  await expect(page.locator('[data-hub-status="connected"]')).toBeAttached();
}

/** Joined the room's group AND caught up: nothing is in flight, nothing can be missed. */
async function waitForRoomLive(page: Page) {
  await expect(page.locator('[data-room-status="live"]')).toBeAttached();
}

const presenceLine = (page: Page) => page.getByText('Online now:');

/** Open a room from the sidebar, the way a user would. */
async function openRoom(page: Page, name: string) {
  await page.goto('/chat');
  await waitForHub(page);
  await page.getByRole('navigation', { name: 'Your conversations' }).getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeFocused();
  await waitForRoomLive(page);
}

/** A separate browser context = a separate person: own cookies, own WebSocket. */
async function signIn(
  browser: Browser,
  email: string,
  options: BrowserContextOptions = {},
  beforeOpen?: (context: BrowserContext) => Promise<unknown>,
) {
  const context = await browser.newContext({ storageState: signedOut, ...options });
  await beforeOpen?.(context);
  const page = await context.newPage();
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Password').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await waitForHub(page);
  return { context, page };
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))).toEqual([]);
}

// ---------- Two people, one room ----------

test('two users chat in real time: presence, typing, messages and announcements', async ({ browser }) => {
  const ana = await signIn(browser, 'ana@demo.edu');
  const bruno = await signIn(browser, 'bruno@demo.edu');
  const room = unique('Room');

  // Ana creates a room and lands in it
  await ana.page.getByRole('textbox', { name: 'New conversation' }).fill(room);
  await ana.page.getByRole('button', { name: 'Create' }).click();
  await expect(ana.page.getByRole('heading', { level: 1, name: room })).toBeVisible();
  await waitForRoomLive(ana.page);

  // Bruno sees it under "Other conversations" (after a reload: room lists aren't pushed) and joins
  await bruno.page.reload();
  await bruno.page.getByRole('button', { name: `Join ${room}` }).click();
  await expect(bruno.page.getByRole('heading', { level: 1, name: room })).toBeVisible();
  await waitForRoomLive(bruno.page);

  // Presence: Ana sees Bruno arrive
  await expect(presenceLine(ana.page)).toContainText('Bruno Lima');

  // Typing: Bruno types, Ana sees it; it is not announced
  await composer(bruno.page).pressSequentially('Hi');
  await expect(ana.page.getByText('Bruno Lima is typing…')).toBeVisible();

  // A message from Bruno reaches Ana, is announced once in the polite region, and ends "typing"
  const fromBruno = unique('Hello from Bruno');
  await composer(bruno.page).fill(fromBruno);
  await composer(bruno.page).press('Enter');
  await expect(messageList(ana.page).getByText(fromBruno)).toBeVisible();
  await expect(liveRegion(ana.page)).toHaveText(`Bruno Lima: ${fromBruno}`);
  await expect(ana.page.getByText('Bruno Lima is typing…')).toBeHidden();

  // Bruno's own message is confirmed, shown as "You", and NOT announced to Bruno
  const own = messageList(bruno.page).getByRole('listitem').filter({ hasText: fromBruno });
  await expect(own.getByText('Sending…')).toBeHidden();
  await expect(own.getByText('You', { exact: true })).toBeVisible();
  await expect(liveRegion(bruno.page)).toHaveText('');

  // And back
  const fromAna = unique('Hi Bruno');
  await composer(ana.page).fill(fromAna);
  await ana.page.getByRole('button', { name: 'Send' }).click();
  await expect(messageList(bruno.page).getByText(fromAna)).toBeVisible();
  await expect(liveRegion(bruno.page)).toHaveText(`Ana Souza: ${fromAna}`);

  // Bruno closes his tab: Ana sees him go
  await bruno.context.close();
  await expect(presenceLine(ana.page)).not.toContainText('Bruno Lima');

  await ana.context.close();
});

test('a user who joins later sees the history', async ({ browser }) => {
  const ana = await signIn(browser, 'ana@demo.edu');
  const room = unique('History');
  await ana.page.getByRole('textbox', { name: 'New conversation' }).fill(room);
  await ana.page.getByRole('button', { name: 'Create' }).click();
  const earlier = unique('Before you came');
  await composer(ana.page).fill(earlier);
  await composer(ana.page).press('Enter');
  await expect(messageList(ana.page).getByText(earlier)).toBeVisible();

  const bruno = await signIn(browser, 'bruno@demo.edu');
  await bruno.page.getByRole('button', { name: `Join ${room}` }).click();
  await expect(messageList(bruno.page).getByText(earlier)).toBeVisible();
  await expect(liveRegion(bruno.page)).toHaveText(''); // history is not news

  await Promise.all([ana.context.close(), bruno.context.close()]);
});

test('a user who was offline catches up on what they missed', async ({ browser }) => {
  const ana = await signIn(browser, 'ana@demo.edu');
  const room = unique('Offline');
  await ana.page.getByRole('textbox', { name: 'New conversation' }).fill(room);
  await ana.page.getByRole('button', { name: 'Create' }).click();
  await waitForRoomLive(ana.page);

  // setOffline() blocks NEW requests but leaves an open WebSocket alone, so route Bruno's hub
  // socket through the test: we can then drop it, and refuse reconnects while he is "offline".
  let offline = false;
  let sockets: { page: WebSocketRoute; server: WebSocketRoute } | undefined;
  const bruno = await signIn(browser, 'bruno@demo.edu', {}, (context) =>
    context.routeWebSocket(/\/hubs\/chat/, (ws) => {
      if (offline) return void ws.close();
      sockets = { page: ws, server: ws.connectToServer() }; // forwards messages both ways
    }),
  );
  await bruno.page.getByRole('button', { name: `Join ${room}` }).click();
  await waitForRoomLive(bruno.page);

  // Bruno loses the network: the socket drops (both ends, so the server sees him leave too)
  offline = true;
  await bruno.context.setOffline(true);
  await sockets!.server.close();
  await sockets!.page.close();
  await expect(bruno.page.locator('[data-hub-status="reconnecting"], [data-hub-status="disconnected"]')).toBeAttached();
  await expect(presenceLine(ana.page)).not.toContainText('Bruno Lima');

  // Ana keeps talking; the push can't reach Bruno
  const missed = [unique('Missed one'), unique('Missed two')];
  for (const body of missed) {
    await composer(ana.page).fill(body);
    await composer(ana.page).press('Enter');
    await expect(
      messageList(ana.page).getByRole('listitem').filter({ hasText: body }).getByText('Sending…'),
    ).toBeHidden();
  }

  // Back online: reconnect, rejoin the group, fetch everything after the last id he had
  offline = false;
  await bruno.context.setOffline(false);
  await expect(bruno.page.locator('[data-hub-status="connected"]')).toBeAttached({ timeout: 30_000 }); // backoff
  await waitForRoomLive(bruno.page);
  await expect(presenceLine(ana.page)).toContainText('Bruno Lima');
  for (const body of missed) await expect(messageList(bruno.page).getByText(body)).toBeVisible();
  // One summary for the backlog, not two announcements
  await expect(liveRegion(bruno.page)).toHaveText('2 new messages while you were away');

  await Promise.all([ana.context.close(), bruno.context.close()]);
});

// ---------- One user ----------

test('sends a message and confirms it', async ({ page }) => {
  await openRoom(page, 'General');
  const body = unique('E2E send');

  await composer(page).fill(body);
  await page.getByRole('button', { name: 'Send' }).click();

  const item = messageList(page).getByRole('listitem').filter({ hasText: body });
  await expect(item).toBeVisible();
  await expect(item.getByText('Sending…')).toBeHidden();
  await expect(composer(page)).toHaveValue('');
});

test('can send using only the keyboard', async ({ page }) => {
  await openRoom(page, 'General');

  // Enter sends from the textarea…
  const viaEnter = unique('Enter');
  await composer(page).focus();
  await page.keyboard.type(viaEnter);
  await page.keyboard.press('Enter');
  await expect(messageList(page).getByText(viaEnter)).toBeVisible();

  // …Shift+Enter is a new line, and Tab reaches Send
  const viaButton = unique('Tab');
  await page.keyboard.type('line one');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type(viaButton);
  await expect(composer(page)).toHaveValue(`line one\n${viaButton}`);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Send' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(messageList(page).getByText(viaButton)).toBeVisible();
});

test('rooms open from the keyboard, with a visible focus ring and the open room marked current', async ({ page }) => {
  await page.goto('/chat');
  await waitForHub(page);
  const link = page.getByRole('navigation', { name: 'Your conversations' }).getByRole('link', { name: 'General' });

  // Reach the link by keyboard (Shift+Tab, Tab) so :focus-visible applies, as it does for a real user
  await link.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await expect(link).not.toHaveCSS('box-shadow', 'none'); // the focus ring is a ring-* box-shadow

  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'General' })).toBeFocused();
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(link).toHaveCSS('font-weight', '600'); // not color alone (WCAG 1.4.1)
  await expect(link).not.toHaveCSS('border-left-color', 'rgba(0, 0, 0, 0)'); // the accent bar
});

test('the message history can be scrolled with the keyboard', async ({ page }) => {
  await openRoom(page, 'General');
  const history = page.getByRole('region', { name: 'Message history' });
  await history.focus();
  await expect(history).toBeFocused();
});

// 640×360 CSS px is what a 1280×720 screen shows at 200% zoom (WCAG 1.4.10 Reflow), and close to a phone.
test.describe('narrow viewport (phone, or 200% zoom)', () => {
  test.use({ viewport: { width: 640, height: 360 } });

  test('shows one pane at a time: the list, then the room with a way back', async ({ page }) => {
    await page.goto('/chat');
    await waitForHub(page);
    const list = page.getByRole('navigation', { name: 'Your conversations' });
    await list.getByRole('link', { name: 'General' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'General' })).toBeFocused();
    await waitForRoomLive(page);

    // The list is gone, so the messages get the room. Composer and history are both usable.
    await expect(list).toBeHidden();
    await expect(messageList(page)).toBeVisible();
    expect((await messageList(page).boundingBox())!.height).toBeGreaterThan(0);
    await expect(composer(page)).toBeVisible();
    await expectNoAxeViolations(page);

    await page.getByRole('link', { name: 'All conversations' }).click();
    await expect(page).toHaveURL(/\/chat$/);
    await expect(list).toBeVisible();
  });
});

test('chat room has no detectable WCAG 2.2 AA violations', async ({ page }) => {
  await openRoom(page, 'General');
  await composer(page).fill('Olá! €');
  await expectNoAxeViolations(page);
});

test('a room you are not in offers to join, with no violations', async ({ browser }) => {
  const ana = await signIn(browser, 'ana@demo.edu');
  const room = unique('Private-ish');
  await ana.page.getByRole('textbox', { name: 'New conversation' }).fill(room);
  await ana.page.getByRole('button', { name: 'Create' }).click();
  await expect(ana.page.getByRole('heading', { level: 1, name: room })).toBeVisible();
  const roomUrl = ana.page.url();

  const bruno = await signIn(browser, 'bruno@demo.edu');
  await bruno.page.goto(roomUrl);
  await expect(bruno.page.getByRole('button', { name: `Join ${room}` }).last()).toBeVisible();
  await expect(bruno.page.getByText("You're not in this conversation yet.")).toBeVisible();
  await expectNoAxeViolations(bruno.page);

  await Promise.all([ana.context.close(), bruno.context.close()]);
});

// ---------- Security ----------

test('API returns 401, not a redirect, without a session', async ({ playwright }) => {
  const anonymous = await playwright.request.newContext({ storageState: signedOut });
  const response = await anonymous.get('/api/conversations', { maxRedirects: 0 });
  expect(response.status()).toBe(401);
  await anonymous.dispose();
});

test('rejects a send without the antiforgery header', async ({ page }) => {
  await page.goto('/chat');
  // page.request has the auth cookie but doesn't add X-XSRF-TOKEN the way axios does
  const response = await page.request.post('/api/conversations/1/messages', {
    data: { clientMessageId: crypto.randomUUID(), body: 'forged' },
  });
  expect(response.status()).toBe(400);
});

test('redirects to sign-in and back when there is no session', async ({ browser }) => {
  const context = await browser.newContext({ storageState: signedOut });
  const page = await context.newPage();
  await page.goto('/chat');
  await expect(page).toHaveURL(/\/login\?returnUrl=(\/|%2F)chat$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeFocused();

  await page.getByRole('textbox', { name: 'Email' }).fill(process.env.E2E_EMAIL ?? 'admissions@demo.edu');
  await page.getByLabel('Password').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await context.close();
});

test('unknown API routes are 404, not the SPA', async ({ request }) => {
  const response = await request.get('/api/does-not-exist');
  expect(response.status()).toBe(404);
});

test('signing out lands on sign-in without a return URL', async ({ page }) => {
  await openRoom(page, 'General');
  await page.getByRole('button', { name: 'Sign out' }).click();

  // reason 'signed-out': the user chose to leave, so there's nothing to come back to
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/chat');
  await expect(page).toHaveURL(/\/login\?returnUrl=(\/|%2F)chat$/);
});

test('a session that expires on the page sends the user to sign-in and back', async ({ page, context }) => {
  await openRoom(page, 'General');
  const roomPath = new URL(page.url()).pathname;
  await context.clearCookies(); // the server no longer knows us: the next API call is a 401

  await composer(page).fill(unique('After expiry'));
  await page.getByRole('button', { name: 'Send' }).click();

  // reason 'expired': emitted by the axios interceptor, redirected by main.ts
  await expect(page).toHaveURL(new RegExp(`/login\\?returnUrl=(${roomPath}|${encodeURIComponent(roomPath)})$`));
});

// ---------- Sign-in page, theme, routing ----------

test('sign-in page has no detectable WCAG 2.2 AA violations', async ({ browser }) => {
  const context = await browser.newContext({ storageState: signedOut });
  const page = await context.newPage();
  await page.goto('/login');
  await expectNoAxeViolations(page);
  await context.close();
});

// The semantic tokens mirror in dark mode (docs/design-tokens.md); prove the pairs still pass contrast.
test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });

  test('chat room has no detectable WCAG 2.2 AA violations', async ({ page }) => {
    await openRoom(page, 'General');
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
    await composer(page).fill('Olá! €');
    await expectNoAxeViolations(page);
  });

  test('sign-in page has no detectable WCAG 2.2 AA violations', async ({ browser }) => {
    const context = await browser.newContext({ storageState: signedOut, colorScheme: 'dark' });
    const page = await context.newPage();
    await page.goto('/login');
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
    await expectNoAxeViolations(page);
    await context.close();
  });
});

test('theme toggle switches and remembers the color scheme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openRoom(page, 'General');
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(page.locator('html')).toHaveClass(/dark-mode/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark-mode/);
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark-mode/);
});

test('files under a _ folder are not routes', async ({ page }) => {
  await page.goto('/chat/_components/MessageList');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
});
