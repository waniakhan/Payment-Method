(() => {
  const CART_KEY = 'fbl-digimall-cart-v1';
  const PDP_URL = '/storefront/product.html';
  const CART_URL = '/storefront/cart.html';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  function readCart() {
    try {
      const value = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
      const supportedPayment = ['noor', 'baadmay', 'bank-card', 'full'].includes(value.paymentMethod?.key);
      const paymentMethod = supportedPayment ? value.paymentMethod : null;
      return { items: Array.isArray(value.items) ? value.items : [], paymentMethod, tenure: paymentMethod ? (value.tenure || null) : null };
    } catch {
      return { items: [], paymentMethod: null, tenure: null };
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartLinks();
  }

  function moneyValue(text) {
    return Number(String(text || '').replace(/[^\d.]/g, '')) || 0;
  }

  function updateCartLinks() {
    const cart = readCart();
    const count = cart.items.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
    const total = cart.items.reduce((sum, item) => sum + moneyValue(item.price) * Number(item.quantity || 1), 0);
    $$('a').filter((link) => link.querySelector('.fa-bag-shopping')).forEach((link) => {
      link.href = CART_URL;
      const badge = link.querySelector('.bg-crimson');
      if (badge) badge.textContent = String(count);
      const price = link.querySelector('.text-left .font-bold, .text-left span:last-child');
      if (price && /(?:PKR|Rs)/i.test(price.textContent)) price.textContent = `PKR ${total.toLocaleString('en-US')}`;
    });
    $$('a[href="/storefront/cart.html"]').forEach((link) => {
      const badge = link.querySelector('.cart-count');
      if (badge) badge.textContent = String(count);
    });
  }

  async function synchronizeChrome() {
    const path = location.pathname;
    try {
      const response = await fetch('/storefront/home.html');
      if (!response.ok) return;
      const markup = await response.text();
      const template = new DOMParser().parseFromString(markup, 'text/html');
      const currentHeader = $('header');
      const currentFooter = $('footer');
      const sharedHeader = template.querySelector('header');
      const sharedFooter = template.querySelector('footer.digimall-footer') || template.querySelector('footer');
      if (currentHeader && sharedHeader) {
        currentHeader.replaceWith(document.importNode(sharedHeader, true));
      }
      if (currentFooter && sharedFooter) {
        currentFooter.replaceWith(document.importNode(sharedFooter, true));
      }
      updateCartLinks();
    } catch (error) {
      console.warn('Could not synchronize shared storefront chrome.', error);
    }
  }

  function turnFiltersIntoAccordions() {
    const sidebar = $('[data-purpose="catalog-filters"]');
    if (!sidebar) return;
    const panel = sidebar.querySelector('.sticky') || sidebar;
    panel.classList.add('catalog-filter-panel');
    const groups = [...panel.children].filter((group) => group.querySelector(':scope > h3'));
    groups.forEach((group, index) => {
      const heading = group.querySelector(':scope > h3');
      if (!heading) return;
      const accordion = document.createElement('details');
      accordion.className = 'catalog-filter-accordion';
      accordion.open = index === 0;
      const summary = document.createElement('summary');
      summary.className = heading.className;
      summary.innerHTML = `${heading.innerHTML}<span class="filter-chevron" aria-hidden="true">⌄</span>`;
      const content = document.createElement('div');
      content.className = 'catalog-filter-accordion-content';
      while (heading.nextSibling) content.append(heading.nextSibling);
      accordion.append(summary, content);
      group.replaceWith(accordion);
    });
    if (!$('#catalog-accordion-styles')) {
      const style = document.createElement('style');
      style.id = 'catalog-accordion-styles';
      style.textContent = '.catalog-filter-panel{padding:14px!important;gap:8px!important}.catalog-filter-panel .filter-toggle-row{padding:6px 0}.catalog-filter-accordion{border-bottom:1px solid #e2e8f0;padding:0 0 3px}.catalog-filter-accordion summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;padding:7px 0}.catalog-filter-accordion summary::-webkit-details-marker{display:none}.catalog-filter-accordion summary:focus-visible{outline:2px solid #2d9494;outline-offset:3px}.catalog-filter-accordion .filter-chevron{transition:transform .2s}.catalog-filter-accordion[open] .filter-chevron{transform:rotate(180deg)}.catalog-filter-accordion-content{padding:0 0 4px;font-size:12px}.catalog-filter-accordion-content label{margin:4px 0!important}.catalog-filter-accordion-content .grid{gap:6px!important}.catalog-filter-accordion-content input[type=range]{margin:4px 0}.catalog-filter-accordion-content .pb-5{padding-bottom:8px!important}.catalog-filter-accordion-content .space-y-3>*+*{margin-top:8px!important}.catalog-filter-accordion-content .space-y-2>*+*{margin-top:6px!important}';
      document.head.append(style);
    }
  }

  function decorateCatalogCards() {
    const grid = $('[data-purpose="product-list"]');
    if (!grid) return;
    const brands = ['Samsung', 'Xiaomi', 'Infinix', 'Google', 'Apple', 'Haier', 'TCL', 'Lenovo', 'Dell', 'ASUS', 'Oppo', 'Vivo', 'Tecno', 'Orient', 'Dawlance', 'Haier', 'HP'];
    grid.querySelectorAll('article').forEach((card) => {
      const tier = card.querySelector('.absolute.top-3.left-3 > span');
      if (tier && /^(gold|silver|diamond)$/i.test(tier.textContent.trim())) tier.remove();
      const name = card.querySelector('h3, h2, p');
      if (!name || name.previousElementSibling?.classList.contains('product-brand-tag')) return;
      const title = name.textContent.trim();
      const brandAliases = [
        [/^iphone\b/i, 'Apple'],
        [/^pixel\b/i, 'Google'],
        [/^redmi\b/i, 'Xiaomi'],
      ];
      const brand = brandAliases.find(([pattern]) => pattern.test(title))?.[1]
        || brands.find((candidate) => new RegExp(`^${candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\b|\\s)`, 'i').test(title));
      const seller = card.querySelector('h2.text-xs, .uppercase.tracking-wide, [class*="text-gray-500"]')?.textContent.trim().replace(/^By\s+/i, '');
      const label = brand || seller?.split(/\s+/).slice(0, 2).join(' ') || 'Featured';
      const chip = document.createElement('span');
      chip.className = 'product-brand-tag';
      chip.textContent = label;
      name.parentNode.insertBefore(chip, name);
    });
  }

  function normalizeOfficialStoreBadges() {
    $$('body span').forEach((element) => {
      if (!/^official\s+store$/i.test(element.textContent.trim())) return;
      element.classList.add('standard-official-store');
      if (!element.querySelector('.official-store-icon')) {
        const icon = document.createElement('span');
        icon.className = 'official-store-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = '✓';
        element.prepend(icon);
      }
    });
  }

  function addProductOfficialBadge() {
    const title = $('[data-purpose="product-meta-actions"] h1');
    if (!title || $('.pdp-official-store')) return;
    const badge = document.createElement('span');
    badge.className = 'pdp-official-store standard-official-store';
    badge.innerHTML = '<span class="official-store-icon" aria-hidden="true">✓</span> Official Store';
    title.insertAdjacentElement('afterend', badge);
  }

  function addSharedStorefrontStyles() {
    if ($('#storefront-shared-styles')) return;
    const style = document.createElement('style');
    style.id = 'storefront-shared-styles';
    style.textContent = '.product-brand-tag{display:inline-flex;align-items:center;width:max-content;margin:0 0 5px;padding:3px 8px;border:1px solid #b7e4d3;border-radius:999px;background:#e8f8f0;color:#16734c;font-size:10px;font-weight:800;line-height:1.2}.standard-official-store{display:inline-flex!important;align-items:center!important;gap:5px!important;width:max-content!important;padding:4px 9px!important;border:1px solid #16845d!important;border-radius:999px!important;background:linear-gradient(110deg,#176c50,#15936c)!important;color:#fff!important;font-size:10px!important;font-weight:800!important;line-height:1.2!important;box-shadow:0 2px 6px rgba(15,100,70,.15)!important}.official-store-icon{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:50%;background:#fff;color:#148255;font-size:10px;font-weight:900}.pdp-official-store{margin:5px 0 8px}.catalog-filter-accordion{margin:0!important}.catalog-filter-accordion summary{margin:0!important}.catalog-filter-accordion-content .pb-5{padding-bottom:8px!important}.catalog-filter-accordion-content .space-y-3>*+*{margin-top:8px!important}.catalog-filter-accordion-content .space-y-2>*+*{margin-top:6px!important}';
    document.head.append(style);
  }

  function wireCatalogCards() {
    const grid = $('[data-purpose="product-list"]');
    if (!grid) return;
    grid.addEventListener('click', (event) => {
      if (event.target.closest('button, input, a')) return;
      const card = event.target.closest('article');
      if (!card) return;
      const title = card.querySelector('h3, h2, p')?.textContent.trim() || card.querySelector('img')?.alt || 'Product';
      const priceNode = card.querySelector('.text-brand-700, .text-brand-500');
      const image = card.querySelector('img')?.getAttribute('src') || '';
      const params = new URLSearchParams({ name: title, price: priceNode?.textContent.trim() || '', image });
      location.href = `${PDP_URL}?${params.toString()}`;
    });
    grid.querySelectorAll('article').forEach((card) => {
      card.tabIndex = 0;
      card.setAttribute('role', 'link');
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          card.click();
        }
      });
    });
  }

  function showCartError(message) {
    let region = $('#cart-action-message');
    if (!region) {
      region = document.createElement('div');
      region.id = 'cart-action-message';
      region.className = 'mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900';
      const actions = $('[data-purpose="product-meta-actions"] .mt-6.flex.items-center.gap-3');
      actions?.insertAdjacentElement('afterend', region);
    }
    region.innerHTML = message;
  }

  function readProduct() {
    const params = new URLSearchParams(location.search);
    const title = params.get('name');
    const price = params.get('price');
    const image = params.get('image');
    if (!title) return { title: $('h1')?.textContent.trim() || 'TCL 32S51K QLED Full HD Android Smart TV', price: $('.text-2xl.md\\:text-3xl.font-extrabold')?.textContent.trim() || 'PKR 60,999/-', image: '' };
    const heading = $('h1');
    if (heading) heading.textContent = title;
    const previewTitle = $('[data-purpose="product-gallery"] h3');
    if (previewTitle) previewTitle.textContent = title;
    const priceTarget = $('[data-purpose="product-pricing"] .text-crimson');
    if (priceTarget && price) priceTarget.textContent = price;
    const summaryTitle = $('#installment-modal .bg-brand-50 .font-semibold');
    if (summaryTitle) summaryTitle.textContent = title;
    const summaryPrice = $('#installment-modal .bg-brand-50 .font-extrabold');
    if (summaryPrice && price) summaryPrice.textContent = price;
    if (image) {
      const preview = $('[data-purpose="product-gallery"] .relative.w-full.aspect-square');
      const visual = preview?.firstElementChild;
      if (visual && !visual.matches('button')) {
        visual.innerHTML = `<img src="${image.replaceAll('"', '&quot;')}" alt="${title.replaceAll('"', '&quot;')}" class="absolute inset-0 w-full h-full object-contain p-8" loading="lazy">`;
        visual.classList.remove('text-center');
      }
    }
    document.title = `${title} | Faysal Bank Electronics`;
    return { title, price: price || 'PKR 0', image: image || '' };
  }

  function wireProductPayment() {
    const modal = $('#installment-modal');
    const addButton = $$('button').find((button) => button.textContent.includes('ADD TO CART'));
    if (!modal || !addButton) return;
    const noorCard = $('#card-option-noor');
    const fullCard = $('#card-option-full');
    const baadmayCard = $('#card-option-baadmay');
    const noorRadio = $('#pay-opt-noor');
    const fullRadio = $('#pay-opt-full');
    const baadmayRadio = $('#pay-opt-baadmay');
    const tenureContainer = $('#noor-tenure-container');
    const applyButton = [...modal.querySelectorAll('button')].find((button) => button.textContent.includes('Apply') && button.textContent.includes('Continue'));
    const closeButtons = [...modal.querySelectorAll('button')].filter((button) => button !== applyButton);
    [noorRadio, fullRadio, baadmayRadio].forEach((radio) => radio?.removeAttribute('onchange'));
    applyButton?.removeAttribute('onclick');
    closeButtons.forEach((button) => button.removeAttribute('onclick'));

    let pendingPayment = null;
    let pendingTenure = null;
    let pendingMonthlyAmount = null;
    const close = () => modal.classList.add('hidden');

    let errorNode = modal.querySelector('#payment-plan-error');
    if (!errorNode) {
      errorNode = document.createElement('p');
      errorNode.id = 'payment-plan-error';
      errorNode.className = 'hidden mx-6 mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700';
      errorNode.setAttribute('role', 'alert');
      modal.querySelector('.p-6')?.before(errorNode);
    }

    const selectCard = (type) => {
      [[noorCard, 'noor'], [fullCard, 'bank-card'], [baadmayCard, 'baadmay']].forEach(([card, option]) => {
        if (!card) return;
        const selected = type === option;
        card.classList.toggle('border-brand', selected);
        card.classList.toggle('bg-teal-50/30', selected);
        card.classList.toggle('border-gray-200', !selected);
      });
      tenureContainer?.classList.toggle('hidden', type !== 'noor');
    };

    const getSelectedPlan = () => {
      if (noorRadio?.checked) {
        const selected = $('input[name="tenure_plan"]:checked', modal);
        if (!selected) return null;
        const selectedLabel = selected.closest('label');
        const monthlyAmountMatch = selectedLabel?.textContent.match(/PKR\s*([\d,]+(?:\.\d+)?)\s*\/\s*mo/i);
        return {
          key: 'noor',
          label: 'Faysal Noor Card installments',
          tenure: selectedLabel?.querySelector('span')?.textContent.trim() || selected.value || 'Selected tenure',
          monthlyAmount: monthlyAmountMatch ? Number(monthlyAmountMatch[1].replace(/,/g, '')) : null
        };
      }
      if (baadmayRadio?.checked) {
        return { key: 'baadmay', label: 'Baadmay | Buy Now, Pay Later', tenure: null };
      }
      if (fullRadio?.checked) {
        return { key: 'bank-card', label: 'Other bank card (Visa / Mastercard), pay in full', tenure: null };
      }
      return null;
    };

    const getCartPlanName = (cart) => {
      if (!cart.paymentMethod) return '';
      return cart.tenure ? `${cart.paymentMethod.label} - ${cart.tenure}` : cart.paymentMethod.label;
    };

    const validateAgainstCart = (plan) => {
      if (!plan) return true;
      const cart = readCart();
      if (!cart.paymentMethod) {
        errorNode.classList.add('hidden');
        errorNode.textContent = '';
        return true;
      }
      const mismatch = cart.paymentMethod.key !== plan.key ||
        (cart.tenure || null) !== (plan.tenure || null);
      if (mismatch) {
        errorNode.textContent = `This cart already uses ${getCartPlanName(cart)}. Choose the same plan for every cart item.`;
        errorNode.classList.remove('hidden');
        return false;
      }
      errorNode.classList.add('hidden');
      errorNode.textContent = '';
      return true;
    };

    window.openInstallmentModal = () => {
      pendingPayment = null;
      pendingTenure = null;
      pendingMonthlyAmount = null;
      [noorRadio, fullRadio, baadmayRadio].forEach((radio) => { if (radio) radio.checked = false; });
      $$('input[name="tenure_plan"]', modal).forEach((input) => { input.checked = false; });
      selectCard(null);
      errorNode.classList.add('hidden');
      errorNode.textContent = '';
      modal.classList.remove('hidden');
    };

    noorRadio?.addEventListener('change', () => {
      selectCard('noor');
      validateAgainstCart(getSelectedPlan());
    });
    fullRadio?.addEventListener('change', () => { selectCard('bank-card'); validateAgainstCart(getSelectedPlan()); });
    baadmayRadio?.addEventListener('change', () => {
      selectCard('baadmay');
      validateAgainstCart(getSelectedPlan());
    });
    $$('input[name="tenure_plan"]', modal).forEach((input) => input.addEventListener('change', () => validateAgainstCart(getSelectedPlan())));

    modal.addEventListener('click', (event) => {
      if (event.target === modal) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !modal.classList.contains('hidden')) close();
    });

    applyButton?.addEventListener('click', () => {
      if (noorRadio?.checked && !$('input[name="tenure_plan"]:checked', modal)) {
        errorNode.textContent = 'Select a payment plan to continue.';
        errorNode.classList.remove('hidden');
        return;
      }
      const plan = getSelectedPlan();
      if (!plan) {
        errorNode.textContent = 'Select a payment plan to continue.';
        errorNode.classList.remove('hidden');
        return;
      }
      if (!validateAgainstCart(plan)) return;
      pendingPayment = { key: plan.key, label: plan.label };
      pendingTenure = plan.tenure;
      pendingMonthlyAmount = plan.monthlyAmount ?? null;
      close();
      showCartError('Payment method selected. Add this product to your cart to continue.');
    });

    closeButtons.forEach((button) => button.addEventListener('click', close));
    addButton.addEventListener('click', (event) => {
      event.preventDefault();
      if (!pendingPayment) {
        showCartError('Select a payment plan before adding this product to your cart.');
        window.openInstallmentModal();
        return;
      }
      const cart = readCart();
      const cartTenure = cart.tenure || null;
      const pendingTenureKey = pendingTenure || null;
      if (cart.paymentMethod && (cart.paymentMethod.key !== pendingPayment.key || cartTenure !== pendingTenureKey)) {
        const cartPlan = cartTenure ? `${cart.paymentMethod.label} - ${cartTenure}` : cart.paymentMethod.label;
        showCartError(`This cart already uses <strong>${cartPlan}</strong>. Choose the same plan for every cart item.`);
        return;
      }
      const product = readProduct();
      const qty = Math.max(1, Number($('[data-purpose="product-meta-actions"] input[type="number"]')?.value || 1));
      const key = new URLSearchParams(location.search).get('name') || product.title;
      const existing = cart.items.find((item) => item.key === key);
      if (existing) {
        existing.quantity += qty;
        if (pendingPayment.key === 'noor') existing.noorMonthlyAmount = pendingMonthlyAmount;
      } else {
        cart.items.push({
          key,
          title: product.title,
          price: product.price,
          image: product.image,
          quantity: qty,
          noorMonthlyAmount: pendingPayment.key === 'noor' ? pendingMonthlyAmount : null
        });
      }
      cart.paymentMethod = pendingPayment;
      cart.tenure = pendingTenure;
      saveCart(cart);
      showCartError(`Added to cart using <strong>${pendingPayment.label}</strong>. <a class="font-bold underline" href="${CART_URL}">View cart</a>.`);
    });
  }

  function wireCartPage() {
    const root = $('#storefront-cart');
    if (!root) return;
    const render = () => {
      const cart = readCart();
      const itemsRoot = $('#cart-items');
      const empty = $('#cart-empty');
      const summary = $('#cart-summary');
      const count = cart.items.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
      const total = cart.items.reduce((sum, item) => sum + moneyValue(item.price) * Number(item.quantity || 1), 0);
      if (itemsRoot) {
        itemsRoot.innerHTML = cart.items.map((item, index) => `<article class="flex flex-col sm:flex-row gap-4 border-b border-gray-200 py-5" data-cart-index="${index}">${item.image ? `<img src="${item.image}" alt="" class="w-24 h-24 rounded-lg bg-gray-50 object-contain">` : '<div class="w-24 h-24 rounded-lg bg-gray-100"></div>'}<div class="flex-1"><h2 class="font-bold text-gray-900">${item.title}</h2><p class="mt-1 text-sm text-gray-500">Payment: ${cart.paymentMethod?.label || 'Not selected'}${cart.tenure ? ` · ${cart.tenure}` : ''}</p><p class="mt-2 font-bold text-brand-700">${item.price}</p><label class="mt-2 inline-flex items-center gap-2 text-sm">Qty <input class="cart-quantity w-16 rounded border border-gray-300 p-1" type="number" min="1" value="${item.quantity}" data-cart-index="${index}"></label></div><button class="remove-cart-item self-start rounded border border-gray-300 px-3 py-2 text-xs" type="button" data-cart-index="${index}">Remove</button></article>`).join('');
      }
      empty?.classList.toggle('hidden', cart.items.length > 0);
      itemsRoot?.classList.toggle('hidden', cart.items.length === 0);
      summary?.classList.toggle('hidden', cart.items.length === 0);
      const totalNode = $('#cart-total');
      if (totalNode) totalNode.textContent = `PKR ${total.toLocaleString('en-US')}`;
      const itemCount = $('#cart-item-count');
      if (itemCount) itemCount.textContent = `${count} item${count === 1 ? '' : 's'}`;
      const methodNode = $('#cart-payment-summary');
      if (methodNode) methodNode.textContent = cart.paymentMethod ? [cart.paymentMethod.label, cart.tenure].filter(Boolean).join(' · ') : 'No payment method selected';
      $$('input[name="cart-payment-method"]').forEach((input) => { input.checked = input.value === cart.paymentMethod?.key; });
      const checkoutButton = $('#cart-checkout-button');
      if (checkoutButton) {
        checkoutButton.disabled = cart.items.length === 0;
        checkoutButton.classList.toggle('opacity-70', cart.items.length === 0);
      }
      updateCartLinks();
    };
    root.addEventListener('change', (event) => {
      if (event.target.matches('.cart-quantity')) {
        const cart = readCart();
        const index = Number(event.target.dataset.cartIndex);
        if (cart.items[index]) cart.items[index].quantity = Math.max(1, Number(event.target.value) || 1);
        saveCart(cart);
        render();
      }
      if (event.target.matches('input[name="cart-payment-method"]')) {
        const cart = readCart();
        cart.paymentMethod = { key: 'bank-card', label: 'Other bank card (Visa / Mastercard), pay in full' };
        cart.tenure = null;
        saveCart(cart);
        const notice = $('#cart-payment-notice');
        if (notice) notice.textContent = 'Payment method updated for all items in your cart.';
        render();
      }
    });
    root.addEventListener('click', (event) => {
      if (event.target.matches('.remove-cart-item')) {
        const cart = readCart();
        cart.items.splice(Number(event.target.dataset.cartIndex), 1);
        if (!cart.items.length) {
          cart.paymentMethod = null;
          cart.tenure = null;
        }
        saveCart(cart);
        render();
      }
    });

    $('#cart-checkout-button')?.addEventListener('click', () => {
      const cart = readCart();
      if (cart.paymentMethod?.key === 'baadmay') {
        window.location.href = '/storefront/baadmay-checkout.html';
      } else if (cart.paymentMethod?.key === 'noor') {
        window.location.href = '/storefront/payfast-checkout.html';
      } else if (['bank-card', 'full'].includes(cart.paymentMethod?.key)) {
        window.location.href = '/storefront/payfast-checkout.html';
      }
    });
    render();
  }

  function wirePayfastCheckout() {
    const root = $('#payfast-checkout');
    if (!root) return;
    const cart = readCart();
    const total = cart.items.reduce((sum, item) => sum + moneyValue(item.price) * Number(item.quantity || 1), 0);
    const totalNode = $('#payfast-total');
    const dateNode = $('#payfast-date');
    if (totalNode) totalNode.textContent = `PKR ${total.toFixed(2)}`;
    if (dateNode) dateNode.textContent = new Date().toISOString().slice(0, 10);
    $('#payfast-back')?.addEventListener('click', () => window.location.assign('/storefront/cart.html'));
    const isNoorCheckout = cart.paymentMethod?.key === 'noor';
    if (isNoorCheckout) {
      $('#noor-payment-details')?.classList.remove('hidden');
      const tenureNode = $('#noor-detail-tenure');
      const productTotalNode = $('#noor-detail-total');
      const installmentNode = $('#noor-detail-installment');
      const monthlyAmountKnown = cart.items.every((item) => item.noorMonthlyAmount !== null && item.noorMonthlyAmount !== undefined && Number.isFinite(Number(item.noorMonthlyAmount)));
      const monthlyTotal = monthlyAmountKnown
        ? cart.items.reduce((sum, item) => sum + Number(item.noorMonthlyAmount) * Number(item.quantity || 1), 0)
        : null;
      if (tenureNode) tenureNode.textContent = cart.tenure || '—';
      if (productTotalNode) productTotalNode.textContent = `PKR ${total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      if (installmentNode) {
        installmentNode.textContent = monthlyTotal === null
          ? 'Varies at checkout'
          : `PKR ${monthlyTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / month`;
      }
    }

    const paymentStep = $('#payfast-payment-step');
    const acsStep = $('#payfast-acs-step');
    const resultStep = $('#payfast-result-step');
    const merchantStep = $('#payfast-merchant-step');
    const resultTitle = $('#payfast-result-title');
    const resultMessage = $('#payfast-result-message');
    const resultIcon = $('#payfast-result-icon');
    const resultBack = $('#payfast-result-back');
    let countdownTimer = null;
    let successfulDemo = false;

    const showMerchantConfirmation = () => {
      if (countdownTimer) {
        window.clearInterval(countdownTimer);
        countdownTimer = null;
      }
      resultStep?.classList.add('hidden');
      merchantStep?.classList.remove('hidden');
      $('#payfast-demo-banner')?.classList.add('hidden');
      saveCart({ items: [], paymentMethod: null, tenure: null });
      window.scrollTo(0, 0);
    };

    $$('[data-open-payfast-acs]').forEach((button) => button.addEventListener('click', () => {
      paymentStep?.classList.add('hidden');
      acsStep?.classList.remove('hidden');
      window.scrollTo(0, 0);
    }));

    $('#payfast-auth-submit')?.addEventListener('click', () => {
      const outcome = $('#payfast-auth-result')?.value || 'Y';
      acsStep?.classList.add('hidden');
      resultStep?.classList.remove('hidden');
      successfulDemo = outcome === 'Y';
      if (resultIcon) {
        resultIcon.textContent = successfulDemo ? '✓' : '!';
        resultIcon.classList.toggle('bg-emerald-100', successfulDemo);
        resultIcon.classList.toggle('text-emerald-600', successfulDemo);
        resultIcon.classList.toggle('bg-red-100', !successfulDemo);
        resultIcon.classList.toggle('text-red-600', !successfulDemo);
      }
      if (resultTitle) resultTitle.textContent = successfulDemo ? 'Payment Successful' : 'Payment Not Completed';
      if (successfulDemo) {
        let seconds = 5;
        if (resultMessage) resultMessage.textContent = `Demo payment approved. Redirecting to merchant in 00:0${seconds}.`;
        if (resultBack) resultBack.textContent = 'Back to Merchant';
        countdownTimer = window.setInterval(() => {
          seconds -= 1;
          if (seconds <= 0) {
            showMerchantConfirmation();
            return;
          }
          if (resultMessage) resultMessage.textContent = `Demo payment approved. Redirecting to merchant in 00:0${seconds}.`;
        }, 1000);
      } else {
        if (resultMessage) resultMessage.textContent = `Demo authentication outcome: ${outcome}. No payment was made.`;
        if (resultBack) resultBack.textContent = 'Back to Payment Page';
      }
      window.scrollTo(0, 0);
    });

    resultBack?.addEventListener('click', () => {
      if (successfulDemo) {
        showMerchantConfirmation();
        return;
      }
      resultStep?.classList.add('hidden');
      paymentStep?.classList.remove('hidden');
      window.scrollTo(0, 0);
    });
  }

  function wireBaadmayCheckout() {
    const root = $('#baadmay-checkout');
    if (!root) return;
    const cart = readCart();
    const errorNode = $('#baadmay-checkout-error');
    const mobileInput = $('#baadmay-mobile');
    const continueButton = $('#baadmay-continue');
    const amountNode = $('#baadmay-first-payment');
    const mobileStep = $('#baadmay-mobile-step');
    const otpStep = $('#baadmay-otp-step');
    const nameStep = $('#baadmay-name-step');
    const passcodeStep = $('#baadmay-passcode-step');
    const scheduleStep = $('#baadmay-schedule-step');
    const cardStep = $('#baadmay-card-step');
    const otpAmountNode = $('#baadmay-otp-first-payment');
    const nameAmountNode = $('#baadmay-name-first-payment');
    const passcodeAmountNode = $('#baadmay-passcode-first-payment');
    const cardAmountNode = $('#baadmay-card-first-payment');
    const backButton = $('#baadmay-back');
    backButton?.addEventListener('click', () => {
      if (cardStep && !cardStep.classList.contains('hidden')) {
        cardStep.classList.add('hidden');
        scheduleStep?.classList.remove('hidden');
        return;
      }
      if (scheduleStep && !scheduleStep.classList.contains('hidden')) {
        scheduleStep.classList.add('hidden');
        passcodeStep?.classList.remove('hidden');
        return;
      }
      if (passcodeStep && !passcodeStep.classList.contains('hidden')) {
        passcodeStep.classList.add('hidden');
        nameStep?.classList.remove('hidden');
        return;
      }
      if (nameStep && !nameStep.classList.contains('hidden')) {
        nameStep.classList.add('hidden');
        otpStep?.classList.remove('hidden');
        return;
      }
      if (otpStep && !otpStep.classList.contains('hidden')) {
        otpStep.classList.add('hidden');
        mobileStep?.classList.remove('hidden');
        return;
      }
      window.location.assign('/storefront/cart.html');
    });
    $('#baadmay-cancel')?.addEventListener('click', () => window.location.assign('/storefront/cart.html'));

    if (!cart.items.length || cart.paymentMethod?.key !== 'baadmay') {
      if (errorNode) {
        errorNode.textContent = 'Baadmay checkout is unavailable for this cart.';
        errorNode.classList.remove('hidden');
      }
      if (continueButton) continueButton.disabled = true;
      return;
    }

    const total = cart.items.reduce((sum, item) => sum + moneyValue(item.price) * Number(item.quantity || 1), 0);
    const serviceFee = 0.45;
    const scheduleTotal = Math.round((total + serviceFee) * 100) / 100;
    const installment = Math.floor(total * 100 / 3) / 100;
    const finalInstallment = Math.round((scheduleTotal - installment * 2) * 100) / 100;
    const formatAmount = (amount) => `Rs. ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const formatPaymentAmount = (amount) => `Rs. ${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    const firstInstallment = formatPaymentAmount(installment);
    if (amountNode) amountNode.textContent = firstInstallment;
    if (otpAmountNode) otpAmountNode.textContent = firstInstallment;
    if (nameAmountNode) nameAmountNode.textContent = firstInstallment;
    if (passcodeAmountNode) passcodeAmountNode.textContent = firstInstallment;
    if (cardAmountNode) cardAmountNode.textContent = firstInstallment;
    const setText = (selector, value) => {
      const node = $(selector);
      if (node) node.textContent = value;
    };
    const dueMonth = (offset) => {
      const date = new Date();
      const dueDate = new Date(date.getFullYear(), date.getMonth() + offset, 1);
      return `1st of ${new Intl.DateTimeFormat('en-US', { month: 'short' }).format(dueDate)}`;
    };
    const scheduleFirst = firstInstallment;
    setText('#baadmay-schedule-first', scheduleFirst);
    setText('#baadmay-pay-now-amount', scheduleFirst);
    setText('#baadmay-first-date', dueMonth(1));
    setText('#baadmay-second-date', dueMonth(2));
    setText('#baadmay-second-payment', scheduleFirst);
    setText('#baadmay-third-payment', formatAmount(finalInstallment));
    setText('#baadmay-schedule-total', formatAmount(scheduleTotal));
    setText('#baadmay-card-pay-amount', firstInstallment);

    mobileInput?.addEventListener('input', () => {
      mobileInput.value = mobileInput.value.replace(/\D/g, '').slice(0, 11);
      if (continueButton) continueButton.disabled = mobileInput.value.length !== 11;
    });
    continueButton?.addEventListener('click', () => {
      if (continueButton.disabled || !mobileStep || !otpStep) return;
      mobileStep.classList.add('hidden');
      otpStep.classList.remove('hidden');
    });
    $('#baadmay-demo-otp-continue')?.addEventListener('click', () => {
      otpStep?.classList.add('hidden');
      nameStep?.classList.remove('hidden');
    });
    $('#baadmay-name-continue')?.addEventListener('click', () => {
      const notice = $('#baadmay-name-demo-notice');
      if (!$('#baadmay-full-name')?.value.trim()) {
        notice?.classList.remove('hidden');
        return;
      }
      nameStep?.classList.add('hidden');
      passcodeStep?.classList.remove('hidden');
    });
    $('#baadmay-passcode-continue')?.addEventListener('click', () => {
      passcodeStep?.classList.add('hidden');
      scheduleStep?.classList.remove('hidden');
    });
    $('#baadmay-add-card')?.addEventListener('click', () => {
      scheduleStep?.classList.add('hidden');
      cardStep?.classList.remove('hidden');
    });
    $('#baadmay-card-back')?.addEventListener('click', () => {
      cardStep?.classList.add('hidden');
      scheduleStep?.classList.remove('hidden');
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    turnFiltersIntoAccordions();
    decorateCatalogCards();
    addSharedStorefrontStyles();
    wireCatalogCards();
    readProduct();
    wireProductPayment();
    wireCartPage();
    wirePayfastCheckout();
    wireBaadmayCheckout();
    await synchronizeChrome();

    updateCartLinks();
  });
})();
