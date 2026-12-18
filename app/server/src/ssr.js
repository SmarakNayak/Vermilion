import { browserPool } from "./puppeteer";

export async function renderInscriptionCard({inscriptionMetadata, host = "vermilion.place"}) {
  try {
    let t0 = performance.now();
    let browser = await browserPool.getBrowser();
    let page = await browser.newPage();
    await page.setViewport({ width: 800, height: 418, deviceScaleFactor: 1 });
    let t1 = performance.now();
    await page.setContent(`
      <!DOCTYPE html>
      <html lang="en">
        <body style="width: 800px; height: 418px; margin: 0px; padding: 0px;">
          <div style="width: 800px; height: 418px; padding: 45px; display: flex; justify-content: center; align-items: center; box-sizing: border-box; background-color: white;">
            <img src="https://${host}/bun/rendered_content/${inscriptionMetadata.id}" style="max-width: 100%; max-height: 100%;"/>
          </div>
        </body>
      </html>`,
      { waitUntil: 'load' }
    );
    let t2 = performance.now();
    let buffer = await page.screenshot();
    let t3 = performance.now();
    await page.close();
    browserPool.releaseBrowser(browser);
    let t4 = performance.now();
    console.log('Init time:', t1 - t0);
    console.log('Render time:', t2 - t1);
    console.log('Screenshot time:', t3 - t2);
    console.log('Close time:', t4 - t3);
    console.log('Total time:', t4 - t0);
    return buffer;
  } catch (error) {
    console.error('Error rendering inscription card, returning fallback', error);
    let fallback = Bun.file('../client/public/vermilion.place_twitter_800_418.png');
    return Buffer.from(await fallback.arrayBuffer());
  }
}
