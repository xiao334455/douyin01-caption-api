import puppeteer from 'puppeteer-core';
import stealthPlugin from 'puppeteer-extra-plugin-stealth';

// 添加反检测插件
puppeteer.use(stealthPlugin());

// 启动浏览器
async function launchBrowser() {
  return await puppeteer.launch({
    headless: true,
    executablePath: '/opt/google/chrome/chrome', // Vercel 的 Chrome 路径
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-features=VizDisplayCompositor',
      '--single-process',
    ],
  });
}

export default async function handler(req, res) {
  const { url } = req.body;

  if (!url) {
    return res.status(400).json({ error: '缺少视频链接' });
  }

  try {
    const browser = await launchBrowser();
    const page = await browser.newPage();

    // 设置用户代理（防止被封）
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    // 访问抖音页面
    await page.goto(url, { waitUntil: 'networkidle2' });

    // 提取文案（从页面中的 JSON 数据中找）
    const caption = await page.evaluate(() => {
      const script = document.querySelector('script[type="application/json"]');
      if (!script) return null;

      try {
        const data = JSON.parse(script.textContent);
        return (
          data?.video?.caption ||
          data?.item?.desc ||
          data?.item?.caption ||
          data?.video?.desc ||
          null
        );
      } catch (e) {
        console.warn('JSON 解析失败:', e);
        return null;
      }
    });

    await browser.close();

    if (caption) {
      return res.json({ success: true, caption });
    } else {
      return res.json({ success: false, caption: '未找到文案，可能是私密视频或链接错误' });
    }
  } catch (error) {
    console.error('抓取失败:', error);
    return res.status(500).json({ success: false, caption: '服务器出错，请稍后重试' });
  }
}
