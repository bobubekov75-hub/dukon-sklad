{
// ====== МЫНА БУЛ ЖЕРГЕ ӨЗҮҢҮЗДҮН SUPABASE МААЛЫМАТЫН КОЮҢУЗ ======
// Supabase → Project Settings → API (Data API) → Project URL жана anon public key
const SUPABASE_URL = "https://pjlswcvvvtgrcljentun.supabase.co";
const SUPABASE_KEY = "sb_publishable_6H76TzLZKMxNP3J8kzZo3Q_6sRD9BYR";
// ===================================================================
const MARKUP = 1.25;
// Төлөм QR (MBank ELQR, Сапар Б)
const PAY_QR = 'https://pay.payqr.kg/qr/#00020101021132440012c2c.mbank.kg01020210129967035015551302125204999953034175907Sapar%20B63043f99';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => (Math.round(n * 100) / 100).toLocaleString('ru-RU', {maximumFractionDigits: 2});
const salePrice = cost => Math.round(cost * MARKUP * 100) / 100;
function show(el, text, ok) { el.textContent = text; el.className = 'msg ' + (ok ? 'ok' : 'err'); }

if (!SUPABASE_URL.includes('supabase.co')) {
  document.body.innerHTML = '<main><div class="card"><h2>Орнотуу керек</h2><p>index.html файлынын ичинде SUPABASE_URL жана SUPABASE_KEY жазылган эмес.</p></div></main>';
  throw new Error('config');
}
// Почтадагы шилтеме менен кирдиби? (анда сырсөз коюуну сунуштайбыз)
const fromLink = /access_token|type=(magiclink|invite|recovery|signup)/.test(location.hash) || /[?&]code=/.test(location.search);
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ---------- Кирүү ----------
let askedPw = false;
async function boot() {
  const { data } = await db.auth.getSession();
  const logged = !!data.session;
  $('login').classList.toggle('hide', logged);
  $('app').classList.toggle('hide', !logged);
  $('logout').classList.toggle('hide', !logged);
  $('pwBtn').classList.toggle('hide', !logged);
  if (logged && fromLink && !askedPw) { askedPw = true; openPw(); }
}
function mailError(error) {
  return /rate limit/i.test(error.message)
    ? 'Почтага кат жөнөтүү чеги бүттү (саатына 2 кат). Бир сааттан кийин кайра басыңыз же сырсөз менен кириңиз.'
    : 'Жөнөтүлгөн жок: ' + error.message;
}
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('email').value.trim(), password = $('pass').value;
  if (!password) return show($('loginMsg'), 'Сырсөздү жазыңыз. Сырсөзүңүз жок болсо, төмөнкү «Почтага шилтеме жөнөтүү» баскычын басыңыз.', false);
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return show($('loginMsg'), 'Email же сырсөз туура эмес. Сырсөз коюла элек болсо, почтага шилтеме алып кириңиз.', false);
  $('pass').value = '';
  boot();
});
$('linkBtn').onclick = async () => {
  const email = $('email').value.trim();
  if (!email) return show($('loginMsg'), 'Адегенде email\'иңизди жазыңыз.', false);
  const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin } });
  if (error) return show($('loginMsg'), mailError(error), false);
  show($('loginMsg'), 'Почтаңызды текшериңиз (Спам папкасын да). Каттагы шилтемени ушул браузерде ачыңыз.', true);
};
$('logout').onclick = async () => { await stopCam(); await db.auth.signOut(); boot(); };

// ---------- Сырсөз коюу ----------
function openPw() { $('pwMsg').className = 'msg'; $('newPass').value = ''; $('pwModal').classList.remove('hide'); }
$('pwBtn').onclick = openPw;
$('pwClose').onclick = () => $('pwModal').classList.add('hide');
$('pwForm').addEventListener('submit', async e => {
  e.preventDefault();
  const { error } = await db.auth.updateUser({ password: $('newPass').value });
  $('newPass').value = '';
  if (error) return show($('pwMsg'), 'Сакталган жок: ' + error.message, false);
  show($('pwMsg'), '✔ Сырсөз сакталды. Эми email жана ушул сырсөз менен кире аласыз.', true);
});

// ---------- Бөлүмдөр ----------
let tab = 'sell';
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  tab = b.dataset.tab;
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  ['sell', 'recv', 'stock'].forEach(t => $(t).classList.toggle('hide', t !== tab));
  $('scanCard').classList.toggle('hide', tab === 'stock');
  if (tab === 'stock') { stopCam(); loadStock(); }
});

// ---------- Сканер ----------
let qr = null, camOn = false, lastCode = '', lastTime = 0;
async function startCam() {
  qr = qr || new Html5Qrcode('reader');
  try {
    await qr.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 160 } }, onScan);
    camOn = true; $('camBtn').textContent = '⏹ Камераны жабуу';
  } catch (err) {
    show($('scanMsg'), 'Камера ачылган жок. Браузерге камерага уруксат бериңиз (сайт https болушу керек).', false);
  }
}
async function stopCam() {
  if (qr && camOn) { try { await qr.stop(); } catch (_) {} }
  camOn = false; $('camBtn').textContent = '📷 Камераны ачуу';
}
$('camBtn').onclick = () => camOn ? stopCam() : startCam();
$('manualBtn').onclick = () => { const c = $('manual').value.trim(); if (c) { onScan(c, true); $('manual').value = ''; } };
$('manual').addEventListener('keydown', e => { if (e.key === 'Enter') $('manualBtn').click(); });

function onScan(code, force) {
  const now = Date.now();
  if (!force && code === lastCode && now - lastTime < 2000) return; // бир товарды кайра-кайра окубасын
  lastCode = code; lastTime = now;
  if (navigator.vibrate) navigator.vibrate(80);
  if (tab === 'sell') addToCart(code);
  else if (tab === 'recv') fillReceive(code);
}

async function findProduct(code) {
  const { data, error } = await db.from('products').select('*').eq('code', code).maybeSingle();
  if (error) throw error;
  return data;
}

// ---------- Сатуу ----------
let cart = []; // {code,name,cost,qty,stock}
async function addToCart(code) {
  try {
    const p = await findProduct(code);
    if (!p) return show($('scanMsg'), `Бул код базада жок: ${code}. Адегенде «Кабыл алуу» бөлүмүндө киргизиңиз.`, false);
    const item = cart.find(i => i.code === code);
    const inCart = item ? item.qty : 0;
    if (inCart + 1 > p.quantity) return show($('scanMsg'), `«${p.name}» складта жетишсиз (бар: ${p.quantity})`, false);
    if (item) item.qty++;
    else cart.push({ code, name: p.name, cost: Number(p.cost_price), qty: 1, stock: p.quantity });
    show($('scanMsg'), `${p.name} — ${money(salePrice(p.cost_price))} сом ✔`, true);
    renderCart();
  } catch (e) { show($('scanMsg'), 'Ката: ' + e.message, false); }
}
function renderCart() {
  let sum = 0;
  $('cart').innerHTML = cart.map((i, k) => {
    const pr = salePrice(i.cost), line = pr * i.qty; sum += line;
    return `<tr><td>${esc(i.name)}</td><td class="n">${money(pr)}</td>
      <td class="n"><span class="qty"><button data-k="${k}" data-d="-1">−</button>${i.qty}<button data-k="${k}" data-d="1">+</button></span></td>
      <td class="n">${money(line)}</td></tr>`;
  }).join('');
  $('sum').textContent = money(sum);
  $('cartEmpty').classList.toggle('hide', cart.length > 0);
  $('countBtn').disabled = cart.length === 0;
}
$('cart').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = cart[+b.dataset.k], d = +b.dataset.d;
  if (d > 0 && i.qty + 1 > i.stock) return show($('scanMsg'), `Складта ${i.stock} гана бар`, false);
  i.qty += d;
  if (i.qty <= 0) cart.splice(+b.dataset.k, 1);
  renderCart();
});
$('clearBtn').onclick = () => { cart = []; renderCart(); };

$('countBtn').onclick = async () => {
  $('countBtn').disabled = true;
  const items = cart.map(i => ({ code: i.code, qty: i.qty }));
  const { data, error } = await db.rpc('sell', { items });
  if (error) { show($('scanMsg'), 'Сатылган жок: ' + error.message, false); $('countBtn').disabled = false; return; }
  $('checkBody').innerHTML = '<table>' + cart.map(i =>
    `<tr><td>${esc(i.name)} × ${i.qty}</td><td class="n">${money(salePrice(i.cost) * i.qty)}</td></tr>`).join('') + '</table>';
  $('checkSum').textContent = money(Number(data));
  $('payAmt').textContent = money(Number(data));
  $('payBox').classList.add('hide'); $('payBtn').classList.remove('hide');
  $('check').classList.remove('hide');
  cart = []; renderCart();
};
$('checkOk').onclick = () => $('check').classList.add('hide');
$('payBtn').onclick = () => {
  if (!$('payQr').firstChild) {
    const q = qrcode(0, 'M'); q.addData(PAY_QR); q.make();
    $('payQr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 3, scalable: true });
  }
  $('payBtn').classList.add('hide');
  $('payBox').classList.remove('hide');
};

// ---------- Кабыл алуу ----------
async function fillReceive(code) {
  $('rCode').value = code;
  try {
    const p = await findProduct(code);
    if (p) {
      $('rName').value = p.name; $('rCat').value = p.category || 'Башка'; $('rCost').value = p.cost_price;
      $('rInfo').textContent = `Бул товар базада бар. Складта азыр: ${p.quantity} даана. Канча кошулганын жазыңыз.`;
    } else {
      $('rName').value = ''; $('rCost').value = '';
      $('rInfo').textContent = 'Жаңы товар — атын жана баасын жазыңыз.';
      $('rName').focus();
    }
    $('rQty').value = 1; updateSale();
  } catch (e) { show($('recvMsg'), 'Ката: ' + e.message, false); }
}
function updateSale() { $('rSale').textContent = money(salePrice(Number($('rCost').value) || 0)); }
$('rCost').addEventListener('input', updateSale);
$('rCode').addEventListener('change', () => { const c = $('rCode').value.trim(); if (c) fillReceive(c); });

$('recvForm').addEventListener('submit', async e => {
  e.preventDefault();
  const args = {
    p_code: $('rCode').value.trim(), p_name: $('rName').value.trim(), p_category: $('rCat').value,
    p_cost: Number($('rCost').value), p_qty: parseInt($('rQty').value, 10)
  };
  const { error } = await db.rpc('receive', args);
  if (error) return show($('recvMsg'), 'Сакталган жок: ' + error.message, false);
  show($('recvMsg'), `✔ «${args.p_name}» +${args.p_qty} даана складка кошулду`, true);
  $('recvForm').reset(); $('rInfo').textContent = ''; updateSale();
});

// ---------- Склад ----------
let products = [];
async function loadStock() {
  const { data, error } = await db.from('products').select('*').order('name');
  if (error) { $('stockBody').innerHTML = `<tr><td colspan="5">Ката: ${esc(error.message)}</td></tr>`; return; }
  products = data; renderStock();
}
function renderStock() {
  const q = $('search').value.trim().toLowerCase();
  const list = products.filter(p => !q || p.name.toLowerCase().includes(q) || p.code.includes(q));
  $('stockBody').innerHTML = list.map(p => `<tr>
    <td>${esc(p.name)}<div class="muted">${esc(p.code)}</div></td><td class="hm">${esc(p.category)}</td>
    <td class="n">${money(p.cost_price)}</td><td class="n"><b>${money(salePrice(p.cost_price))}</b></td>
    <td class="n ${p.quantity <= 3 ? 'low' : ''}">${p.quantity}</td></tr>`).join('')
    || '<tr><td colspan="5" class="muted">Товар жок</td></tr>';
}
$('search').addEventListener('input', renderStock);
$('reload').onclick = loadStock;

db.auth.onAuthStateChange(() => boot());
boot();
}
