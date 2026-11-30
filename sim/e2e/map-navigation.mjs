/* global document */
import {join} from 'node:path';
import {menu, showMapNavigation} from './menu.mjs';

export async function mapNavigationChecks({browser, base, shots, check}) {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}, hasTouch: true});
  try {
    await page.goto(base);
    await page.getByRole('button', {name: 'Start', exact: true}).click();
    const board = page.getByRole('img', {name: 'Board'});
    await board.waitFor();
    const navigation = page.getByRole('group', {name: 'Map navigation'});
    const handle = page.getByRole('button', {name: 'Move Map navigation'});
    const posture = page.locator('[data-track-space="puk-zone"]');
    await menu(page, 'Map', 'Fit map');
    async function postureClear() {
      return posture.locator('rect').evaluate(element => {
        const r = element.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.width > 0 && Boolean(hit?.closest('.map-window')) && !hit?.closest('.map-zoom');
      });
    }
    check(await navigation.count() === 0 && await postureClear(), 'At fit zoom the initial hidden controls leave PUK posture clear');
    await showMapNavigation(page);
    await page.getByLabel('Find space').selectOption('sirnak');
    const camera = await board.getAttribute('viewBox');
    const before = await navigation.boundingBox();
    const puk = await posture.boundingBox();
    const grip = await handle.boundingBox();
    const x = grip.x + grip.width / 2;
    const y = grip.y + grip.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + puk.x - before.x - before.width / 2, y + puk.y - before.y - before.height / 2, {steps: 8});
    await page.mouse.up();
    check(!await postureClear(), 'Mouse drag can place Map navigation over the PUK posture');
    await menu(page, 'View', 'Map navigation');
    check(await postureClear(), 'Hiding Map navigation uncovers the PUK posture');
    await page.screenshot({path: join(shots, 'map-navigation-puk-clear.png')});
    await showMapNavigation(page);
    const mousePlacement = await navigation.boundingBox();
    const near = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
    await handle.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowUp');
    check(!near(mousePlacement, await navigation.boundingBox()), 'Keyboard arrows preview toolbar movement');
    await page.keyboard.press('Escape');
    check(near(mousePlacement, await navigation.boundingBox()), 'Escape restores the last completed placement');
    await page.keyboard.press('Space');
    for (let i = 0; i < 16; i++) await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    const keyboardPlacement = await navigation.boundingBox();
    check(keyboardPlacement.x < mousePlacement.x && keyboardPlacement.y < mousePlacement.y && await postureClear(), 'Keyboard placement moves on both axes and clears the posture');
    const cdp = await page.context().newCDPSession(page);
    const touchGrip = await handle.boundingBox();
    const touch = { x: touchGrip.x + touchGrip.width / 2, y: touchGrip.y + touchGrip.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [touch]});
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: touch.x - 85, y: touch.y - 55}]});
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    await cdp.detach();
    const touchPlacement = await navigation.boundingBox();
    check(touchPlacement.x < keyboardPlacement.x && touchPlacement.y < keyboardPlacement.y, 'Touch places Map navigation on both axes');
    check(await board.getAttribute('viewBox') === camera && await page.getByRole('button', {name: 'Şırnak', exact: true}).getAttribute('aria-pressed') === 'true', 'Moving or hiding navigation preserves the camera and selection');
    await page.getByRole('button', {name: 'Zoom in', exact: true}).click();
    await board.focus();
    await page.keyboard.press('ArrowLeft');
    await page.getByRole('button', {name: 'Fit map', exact: true}).click();
    check(near(touchPlacement, await navigation.boundingBox()), 'Zoom, pan and fit keep the toolbar in place');
    await page.setViewportSize({width: 390, height: 844});
    await page.waitForFunction(() => {
      const map = document.querySelector('.map-window');
      const bar = document.querySelector('.map-zoom')?.getBoundingClientRect();
      if (!map || !bar) return false;
      const bounds = map.getBoundingClientRect();
      return map.scrollWidth > map.clientWidth && bar.left >= bounds.left && bar.right <= bounds.left + map.clientWidth + 1 && bar.top >= bounds.top && bar.bottom <= bounds.top + map.clientHeight + 1;
    });
    const narrow = await navigation.boundingBox();
    await page.locator('.map-window').evaluate(map => { map.scrollLeft = 200; });
    check(near(narrow, await navigation.boundingBox()), 'Map scrolling at narrow width leaves the controls reachable');
    await page.setViewportSize({width: 1920, height: 1080});
    const restorePosition = await navigation.boundingBox();
    check(near(touchPlacement, restorePosition), 'Growing the map restores the preferred toolbar position');
  } finally {
    await page.close();
  }
}
