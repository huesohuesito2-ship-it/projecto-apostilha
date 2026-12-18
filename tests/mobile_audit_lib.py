import json, os
BASE = "https://mail-preview-app--9hfnzc4m.preview.emergentagent.com"
JS = open('/app/tests/mobile_audit_metrics.js').read()
OUT = '/app/tests/mobile_shots'
os.makedirs(OUT, exist_ok=True)
DEVICES = {
    "ios": dict(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True,
                user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"),
    "android": dict(viewport={"width": 412, "height": 915}, device_scale_factor=2.6, is_mobile=True, has_touch=True,
                    user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"),
    "small": dict(viewport={"width": 360, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True,
                  user_agent="Mozilla/5.0 (Linux; Android 10; SM-A105) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"),
    "se": dict(viewport={"width": 375, "height": 667}, device_scale_factor=2, is_mobile=True, has_touch=True,
               user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1"),
}

async def audit(p, name, dev, shots=True, full=True):
    await p.wait_for_timeout(1200)
    try:
        m = await p.evaluate(JS)
    except Exception as e:
        print(name, dev, "EVAL ERR", e); return
    short = {k: v for k, v in m.items() if v not in ([], 0)}
    print(f"## {dev} {name}: " + json.dumps(short, ensure_ascii=False)[:900])
    if shots:
        await p.screenshot(path=f"{OUT}/{dev}_{name}.jpg", type="jpeg", quality=30, full_page=full, scale="css")

async def make_ctx(dev, token=None):
    ctx = await page.context.browser.new_context(**DEVICES[dev])
    if token:
        await ctx.add_init_script(f"window.localStorage.setItem('auth_token', '{token}')")
    return ctx
