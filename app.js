/**
 * Memoriz Catering - Modern Mobile-First Frontend Application Controller
 * Written in Vanilla ES6+ JS. Clean, modular, and robust.
 */

// App Configuration
const SHEET_ID = '1W3HpqoH9ys-QwJPwkSj3Ye9ddD5KB0hUiIip4hHVSZQ';
const MENU_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=Sheet1`;
const TARGET_WHATSAPP_NUMBER = '2348107965414';

// Application State
let menuItems = [];
let cart = [];
let activeCategory = 'All';
let searchQuery = '';

// Pagination Configuration
const ITEMS_PER_PAGE = 6;
let visibleItemsCount = ITEMS_PER_PAGE;

// Catering State
let selectedEventType = '';

// Customizer Temporary Choices
let currentModalItem = null;
let modalSelections = {
  size: null,   // { name: '', priceAdd: 0 }
  soup: null,   // string
  proteins: {}, // { name: { count: 0, price: 0 } }
  drinks: {},   // { name: { count: 0, price: 0 } }
  sides: {},    // { name: { count: 0, price: 0 } }
  qty: 1
};

// Reusable Mock Fallback Data (Loads if spreadsheet endpoints are blocked or fail)
const MOCK_MENU_ITEMS = [
  {
    id: "1",
    name: "Fried Rice",
    price: 2500,
    category: "Main dish",
    description: "Plate of Fried Rice with one meat.",
    proteins: "Extra Chicken Cut(4 Pieces):5000, Extra Goat Meat:1000, Extra Beef:1000, Extra Fish:1000, Extra Assorted Meat:1000",
    drinks: "Extra Zobo:800, Extra Fruit Juice:1500, Extra Yoghurt(small):1500",
    sides: "Extra Moi Moi:1000, Extra Plantain(3 Pieces):500",
    soups: "None",
    sizes: "None"
  },
  {
    id: "2",
    name: "Semo",
    price: 2500,
    category: "Swallow",
    description: "Semo served with one meat.",
    proteins: "Extra Chicken Cut(4 Pieces):5000, Extra Goat Meat:1000",
    drinks: "Extra Zobo:800",
    sides: "None",
    soups: "Egusi, Okoro, Ofe-Oriro",
    sizes: "None"
  },
  {
    id: "3",
    name: "Samosa",
    price: 1500,
    category: "Chops & Snacks",
    description: "Crispy delicious Samosa.",
    proteins: "None",
    drinks: "None",
    sides: "None",
    soups: "None",
    sizes: "None"
  }
];

// Document Elements
const elements = {
  menuGrid: document.getElementById('menu-grid'),
  seeMoreContainer: document.getElementById('see-more-container'),
  categoriesContainer: document.getElementById('categories-container'),
  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  cartNavBtn: document.getElementById('cart-nav-btn'),
  cartCount: document.getElementById('cart-count'),
  cartEmptyState: document.getElementById('cart-empty-state'),
  cartContentWrapper: document.getElementById('cart-content-wrapper'),
  cartList: document.getElementById('cart-list'),
  customerName: document.getElementById('customer-name'),
  summarySubtotal: document.getElementById('summary-subtotal'),
  summaryGrandTotal: document.getElementById('summary-grand-total'),
  cartSummaryQty: document.getElementById('cart-summary-qty'),
  whatsappOrderBtn: document.getElementById('whatsapp-order-btn'),
  
  // Customization Modal Elements
  modalOverlay: document.getElementById('modal-overlay'),
  customizationModal: document.getElementById('customization-modal'),
  modalCloseBtn: document.getElementById('modal-close-btn'),
  modalItemCategory: document.getElementById('modal-item-category'),
  modalItemTitle: document.getElementById('modal-item-title'),
  modalItemBasePrice: document.getElementById('modal-item-base-price'),
  modalItemDescription: document.getElementById('modal-item-description'),
  modalCalculatedPrice: document.getElementById('modal-calculated-price'),
  modalQtyMinus: document.getElementById('modal-qty-minus'),
  modalQtyPlus: document.getElementById('modal-qty-plus'),
  modalQtyValue: document.getElementById('modal-qty-value'),
  modalAddToCartBtn: document.getElementById('modal-add-to-cart-btn'),
  
  // Toast notifications
  toastContainer: document.getElementById('toast-container'),

  // Catering Navigation Tabs
  tabMenu: document.getElementById('tab-menu'),
  tabCatering: document.getElementById('tab-catering'),
  menuSection: document.getElementById('menu-section'),
  cateringSection: document.getElementById('catering-section'),

  // Catering Form
  cateringForm: document.getElementById('catering-planner-form'),
  cateringGuestCount: document.getElementById('catering-guest-count'),
  customEventTypeWrapper: document.getElementById('custom-event-type-wrapper'),
  cateringCustomEventType: document.getElementById('catering-custom-event-type'),
  cateringSubmitBtn: document.getElementById('catering-submit-btn')
};

/* ==========================================================================
   Data Integration & Visualization JSON Parsers
   ========================================================================== */

/**
 * Strips the Google Sheets visualization JSON wrapper and returns parsed objects
 */
function parseGvizText(gvizText) {
  const startIdx = gvizText.indexOf('{');
  const endIdx = gvizText.lastIndexOf('}');
  if (startIdx === -1 || endIdx === -1) {
    throw new Error('Invalid Google Visualization wrapper format');
  }
  const jsonString = gvizText.substring(startIdx, endIdx + 1);
  const data = JSON.parse(jsonString);
  
  const cols = data.table.cols;
  const rows = data.table.rows;
  
  return { cols, rows };
}

/**
 * Parse menu spreadsheet rows
 */
function parseMenuItems(rows) {
  return rows.map((row, index) => {
    const cells = row.c ? row.c.map(cell => cell ? cell.v : null) : [];
    
    while (cells.length < 10) {
      cells.push(null);
    }
    
    const rawCategory = cells[3] || 'General';
    let mappedCategory = 'Extras';
    if (rawCategory === 'Main Meals') {
      mappedCategory = 'Main dish';
    } else if (rawCategory === 'Chops & Snacks') {
      mappedCategory = 'Chops & Snacks';
    } else if (rawCategory === 'Swallow') {
      mappedCategory = 'Swallow';
    } else if (rawCategory === 'Extras') {
      mappedCategory = 'Extras';
    } else if (rawCategory === 'Drinks') {
      mappedCategory = 'Extras';
    }
    
    return {
      id: cells[0] !== null ? String(cells[0]) : `item-${index}`,
      name: cells[1] || 'Tasty Dish',
      price: parseFloat(cells[2]) || 0,
      category: mappedCategory,
      description: cells[4] || '',
      proteins: cells[5] || 'None',
      drinks: cells[6] || 'None',
      sides: cells[7] || 'None',
      soups: cells[8] || 'None',
      sizes: cells[9] || 'None'
    };
  });
}

/**
 * Asynchronously loads Menu data with robust error-handling
 */
async function loadApplicationData() {
  try {
    const menuResponse = await fetch(MENU_URL).then(res => res.text());
    const parsedMenu = parseGvizText(menuResponse);
    menuItems = parseMenuItems(parsedMenu.rows);
    showToast("Menu loaded successfully!", "success");
  } catch (error) {
    console.error("Failed to fetch Google Sheets. Loading premium local fallback data...", error);
    menuItems = MOCK_MENU_ITEMS;
    showToast("Loaded menu in offline fallback mode.", "info");
  } finally {
    initializeUI();
  }
}

/* ==========================================================================
   UI Builder & Layout Rendering
   ========================================================================== */

/**
 * Initial dynamic component setup
 */
function initializeUI() {
  renderCategoryPills();
  renderMenuCatalog();
  updateCartUI();
  setupEventListeners();
  setupCateringLogic();
}

/**
 * Renders the category filter pills list dynamically based on items
 */
function renderCategoryPills() {
  const uniqueCategories = [...new Set(menuItems.map(item => item.category))];
  const order = ['All', 'Main dish', 'Chops & Snacks', 'Extras', 'Swallow'];
  
  const categories = order.filter(cat => cat === 'All' || uniqueCategories.includes(cat));
  
  elements.categoriesContainer.innerHTML = '';
  categories.forEach((cat) => {
    const button = document.createElement('button');
    button.className = `category-pill ${cat === activeCategory ? 'active' : ''}`;
    button.textContent = cat === 'All' ? 'All Items' : cat;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', cat === activeCategory ? 'true' : 'false');
    button.addEventListener('click', () => handleCategoryChange(cat, button));
    elements.categoriesContainer.appendChild(button);
  });
}

/**
 * Renders the menu grid filtering by selected category & search input
 */
function renderMenuCatalog() {
  elements.menuGrid.innerHTML = '';
  
  const filtered = menuItems.filter(item => {
    const matchesCategory = (activeCategory === 'All' || item.category === activeCategory);
    const matchesSearch = item.name.toLowerCase().includes(searchQuery) ||
                          item.description.toLowerCase().includes(searchQuery);
    return matchesCategory && matchesSearch;
  });

  if (filtered.length === 0) {
    elements.menuGrid.innerHTML = `
      <div class="empty-search-state" style="text-align: center; padding: 40px 20px; color: var(--text-gray);">
        <i class="ri-search-eye-line" style="font-size: 36px; color: var(--accent); margin-bottom: 8px; display: block;"></i>
        <p style="font-size: 14px; font-weight: 500;">No dishes found matching your query</p>
        <p style="font-size: 12px; font-weight: 300; margin-top: 4px;">Try searching for other keywords.</p>
      </div>
    `;
    elements.seeMoreContainer.innerHTML = '';
    return;
  }

  const itemsToRender = filtered.slice(0, visibleItemsCount);

  itemsToRender.forEach(item => {
    const card = document.createElement('article');
    card.className = 'menu-card';
    card.setAttribute('data-id', item.id);
    
    card.innerHTML = `
      <div class="card-top">
        <h3 class="card-title">${item.name}</h3>
      </div>
      <p class="card-description">${item.description}</p>
      <div class="card-bottom">
        <span class="card-price"><span class="price-currency">₦</span>${item.price.toLocaleString()}</span>
        <div class="card-actions">
          <button type="button" class="btn-card-secondary btn-view-trigger" title="Customize choice">View</button>
          <button type="button" class="btn-card-primary btn-add-straight" title="Add directly with defaults">Add</button>
        </div>
      </div>
    `;
    
    card.querySelector('.btn-view-trigger').addEventListener('click', () => openCustomizerModal(item));
    card.querySelector('.btn-add-straight').addEventListener('click', () => addStraightUp(item));
    elements.menuGrid.appendChild(card);
  });

  renderSeeMoreButton(filtered.length);
}

/**
 * Renders the load-more/see-more button when there are more items to paginate
 */
function renderSeeMoreButton(totalItems) {
  elements.seeMoreContainer.innerHTML = '';
  if (visibleItemsCount < totalItems) {
    const btn = document.createElement('button');
    btn.className = 'btn-see-more';
    btn.innerHTML = `See More <i class="ri-arrow-down-s-line"></i>`;
    btn.addEventListener('click', () => {
      visibleItemsCount += ITEMS_PER_PAGE;
      renderMenuCatalog();
    });
    elements.seeMoreContainer.appendChild(btn);
  }
}

/**
 * Handles adding an item straight to the cart with default choices
 */
function addStraightUp(item) {
  let sizeOption = null;
  if (item.sizes && item.sizes.toLowerCase() !== 'none') {
    const rawOptions = item.sizes.split(',').map(s => {
      const parts = s.trim().split(':');
      return {
        name: parts[0].trim(),
        val: parseFloat(parts[1]) || 0
      };
    });
    
    const firstVal = rawOptions[0].val;
    const isAbsolute = firstVal >= item.price && item.price > 0;
    
    sizeOption = {
      name: rawOptions[0].name,
      priceAdd: isAbsolute ? (rawOptions[0].val - item.price) : rawOptions[0].val
    };
  }
  
  let soupOption = '';
  if (item.soups && item.soups.toLowerCase() !== 'none') {
    soupOption = item.soups.split(',')[0].trim();
  }
  
  const sizeAdd = sizeOption ? sizeOption.priceAdd : 0;
  const singlePrice = item.price + sizeAdd;
  
  const cartItem = {
    cartId: `cart-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    id: item.id,
    name: item.name,
    category: item.category,
    size: sizeOption ? sizeOption.name : '',
    soup: soupOption,
    proteins: [],
    drinks: [],
    sides: [],
    singlePrice: singlePrice,
    qty: 1
  };
  
  const matchedIndex = cart.findIndex(c => 
    c.id === cartItem.id &&
    c.size === cartItem.size &&
    c.soup === cartItem.soup &&
    c.proteins.length === 0 &&
    c.drinks.length === 0 &&
    c.sides.length === 0
  );
  
  if (matchedIndex > -1) {
    cart[matchedIndex].qty += 1;
    showToast(`Updated quantity for ${cartItem.name}!`, "success");
  } else {
    cart.push(cartItem);
    showToast(`${cartItem.name} added to cart!`, "success");
  }
  
  updateCartUI();
}

/* ==========================================================================
   Search & Filter Event Handlers
   ========================================================================== */

function handleCategoryChange(category, clickedPill) {
  activeCategory = category;
  visibleItemsCount = ITEMS_PER_PAGE;
  
  document.querySelectorAll('.category-pill').forEach(pill => {
    pill.classList.remove('active');
    pill.setAttribute('aria-selected', 'false');
  });
  
  clickedPill.classList.add('active');
  clickedPill.setAttribute('aria-selected', 'true');
  
  renderMenuCatalog();
}

function handleSearch(e) {
  searchQuery = e.target.value.toLowerCase().trim();
  visibleItemsCount = ITEMS_PER_PAGE;
  
  if (searchQuery.length > 0) {
    elements.clearSearchBtn.classList.remove('hidden');
  } else {
    elements.clearSearchBtn.classList.add('hidden');
  }
  
  renderMenuCatalog();
}

function clearSearch() {
  elements.searchInput.value = '';
  searchQuery = '';
  visibleItemsCount = ITEMS_PER_PAGE;
  elements.clearSearchBtn.classList.add('hidden');
  renderMenuCatalog();
}

/* ==========================================================================
   Dynamic Bottom Sheet Customizer Logic
   ========================================================================== */

/**
 * Helper to build a radio group (select one)
 */
function buildRadioGroup(title, optionsStr, groupName, onSelect, isPlain = false) {
  const container = document.createElement('div');
  container.className = 'custom-group';
  
  const h4 = document.createElement('h4');
  h4.className = 'custom-group-title';
  h4.innerHTML = `${title} <span class="required">*</span>`;
  container.appendChild(h4);
  
  const list = document.createElement('div');
  list.className = 'radio-selector-list';
  container.appendChild(list);
  
  let options = [];
  if (isPlain) {
    options = optionsStr.split(',').map(name => ({
      name: name.trim(),
      priceAdd: 0
    }));
  } else {
    const rawOptions = optionsStr.split(',').map(s => {
      const parts = s.trim().split(':');
      return {
        name: parts[0].trim(),
        val: parseFloat(parts[1]) || 0
      };
    });
    
    if (groupName === 'sizes' && currentModalItem) {
      const firstVal = rawOptions[0].val;
      const isAbsolute = firstVal >= currentModalItem.price && currentModalItem.price > 0;
      options = rawOptions.map(opt => ({
        name: opt.name,
        priceAdd: isAbsolute ? (opt.val - currentModalItem.price) : opt.val
      }));
    } else {
      options = rawOptions.map(opt => ({
        name: opt.name,
        priceAdd: opt.val
      }));
    }
  }
  
  options.forEach((option, idx) => {
    const isChecked = idx === 0;
    if (isChecked) {
      onSelect(option);
    }
    
    const itemWrapper = document.createElement('div');
    itemWrapper.style.position = 'relative';
    
    let priceLabel = 'Base Price';
    if (isPlain) {
      priceLabel = '';
    } else if (option.priceAdd > 0) {
      priceLabel = `+₦${option.priceAdd.toLocaleString()}`;
    } else if (option.priceAdd < 0) {
      priceLabel = `-₦${Math.abs(option.priceAdd).toLocaleString()}`;
    }
    
    itemWrapper.innerHTML = `
      <input type="radio" id="radio-${groupName}-${idx}" name="modal-${groupName}" value="${option.name}" class="radio-native" ${isChecked ? 'checked' : ''}>
      <label for="radio-${groupName}-${idx}" class="radio-item-label">
        <div class="radio-left">
          <span class="radio-indicator"></span>
          <span class="radio-name">${option.name}</span>
        </div>
        <span class="radio-add-price">${priceLabel}</span>
      </label>
    `;
    
    itemWrapper.querySelector('input').addEventListener('change', () => {
      onSelect(option);
    });
    
    list.appendChild(itemWrapper);
  });
  
  return container;
}

/**
 * Helper to build a quantity selection group (optional extras with unit prices)
 */
function buildQuantityGroup(title, optionsStr, groupName, onChange) {
  const container = document.createElement('div');
  container.className = 'custom-group';
  
  const h4 = document.createElement('h4');
  h4.className = 'custom-group-title';
  h4.innerHTML = `${title} <span class="status-msg">(Optional)</span>`;
  container.appendChild(h4);
  
  const list = document.createElement('div');
  list.className = 'toppings-list';
  container.appendChild(list);
  
  const options = optionsStr.split(',').map(s => {
    const parts = s.trim().split(':');
    return {
      name: parts[0].trim(),
      price: parseFloat(parts[1]) || 0
    };
  });
  
  options.forEach((option, idx) => {
    onChange(option.name, 0, option.price);
    
    const row = document.createElement('div');
    row.className = 'topping-row';
    row.innerHTML = `
      <div class="topping-info">
        <span class="topping-name">${option.name}</span>
        <span class="topping-price">+₦${option.price.toLocaleString()}</span>
      </div>
      <div class="qty-widget">
        <button type="button" class="qty-btn btn-minus" aria-label="Subtract">
          <i class="ri-subtract-line"></i>
        </button>
        <span class="qty-value count-value">0</span>
        <button type="button" class="qty-btn btn-plus" aria-label="Add">
          <i class="ri-add-line"></i>
        </button>
      </div>
    `;
    
    const minusBtn = row.querySelector('.btn-minus');
    const plusBtn = row.querySelector('.btn-plus');
    const countDisplay = row.querySelector('.count-value');
    
    let count = 0;
    
    minusBtn.addEventListener('click', () => {
      if (count > 0) {
        count--;
        countDisplay.textContent = count;
        onChange(option.name, count, option.price);
      }
    });
    
    plusBtn.addEventListener('click', () => {
      count++;
      countDisplay.textContent = count;
      onChange(option.name, count, option.price);
    });
    
    list.appendChild(row);
  });
  
  return container;
}

/**
 * Opens customizer bottom sheet with initial inputs and configurations
 */
function openCustomizerModal(item) {
  currentModalItem = item;
  
  elements.modalItemCategory.textContent = item.category;
  elements.modalItemTitle.textContent = item.name;
  elements.modalItemBasePrice.textContent = `₦${item.price.toLocaleString()}`;
  elements.modalItemDescription.textContent = item.description;
  
  modalSelections = {
    size: null,
    soup: null,
    proteins: {},
    drinks: {},
    sides: {},
    qty: 1
  };
  elements.modalQtyValue.textContent = '1';
  
  const scrollBody = document.querySelector('.customization-scroll-body');
  scrollBody.innerHTML = '';
  
  if (item.sizes && item.sizes.toLowerCase() !== 'none') {
    const sizeGroup = buildRadioGroup('Select Portion Size', item.sizes, 'sizes', (opt) => {
      modalSelections.size = opt;
      recalculateModalSubtotal();
    });
    scrollBody.appendChild(sizeGroup);
  }
  
  if (item.soups && item.soups.toLowerCase() !== 'none') {
    const soupGroup = buildRadioGroup('Select Soup', item.soups, 'soups', (opt) => {
      modalSelections.soup = opt.name;
    }, true);
    scrollBody.appendChild(soupGroup);
  }
  
  if (item.proteins && item.proteins.toLowerCase() !== 'none') {
    const proteinGroup = buildQuantityGroup('Protein Additions', item.proteins, 'proteins', (name, count, price) => {
      modalSelections.proteins[name] = { count, price };
      recalculateModalSubtotal();
    });
    scrollBody.appendChild(proteinGroup);
  }
  
  if (item.drinks && item.drinks.toLowerCase() !== 'none') {
    const drinkGroup = buildQuantityGroup('Drinks Additions', item.drinks, 'drinks', (name, count, price) => {
      modalSelections.drinks[name] = { count, price };
      recalculateModalSubtotal();
    });
    scrollBody.appendChild(drinkGroup);
  }
  
  if (item.sides && item.sides.toLowerCase() !== 'none') {
    const sideGroup = buildQuantityGroup('Sides Additions', item.sides, 'sides', (name, count, price) => {
      modalSelections.sides[name] = { count, price };
      recalculateModalSubtotal();
    });
    scrollBody.appendChild(sideGroup);
  }
  
  recalculateModalSubtotal();
  
  elements.modalOverlay.classList.add('active');
  elements.customizationModal.classList.add('active');
  elements.customizationModal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeCustomizerModal() {
  elements.modalOverlay.classList.remove('active');
  elements.customizationModal.classList.remove('active');
  elements.customizationModal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  currentModalItem = null;
}

/**
 * Calculates sum of choices dynamically
 */
function recalculateModalSubtotal() {
  if (!currentModalItem) return;
  
  const base = currentModalItem.price;
  const sizeAdd = modalSelections.size ? modalSelections.size.priceAdd : 0;
  
  let additionsTotal = 0;
  
  Object.keys(modalSelections.proteins).forEach(key => {
    const opt = modalSelections.proteins[key];
    additionsTotal += (opt.price * opt.count);
  });
  
  Object.keys(modalSelections.drinks).forEach(key => {
    const opt = modalSelections.drinks[key];
    additionsTotal += (opt.price * opt.count);
  });
  
  Object.keys(modalSelections.sides).forEach(key => {
    const opt = modalSelections.sides[key];
    additionsTotal += (opt.price * opt.count);
  });
  
  const singleItemPrice = base + sizeAdd + additionsTotal;
  const grandSubtotal = singleItemPrice * modalSelections.qty;
  
  elements.modalCalculatedPrice.textContent = `₦${grandSubtotal.toLocaleString()}`;
}

/* ==========================================================================
   Cart Operations & State Updates
   ========================================================================== */

/**
 * Compiles selection state and pushes into Cart Array
 */
function handleAddToCart() {
  if (!currentModalItem) return;
  
  const selectedProteins = [];
  const selectedDrinks = [];
  const selectedSides = [];
  
  let additionsTotal = 0;
  
  Object.keys(modalSelections.proteins).forEach(name => {
    const item = modalSelections.proteins[name];
    if (item.count > 0) {
      selectedProteins.push({ name, count: item.count, price: item.price });
      additionsTotal += (item.price * item.count);
    }
  });
  
  Object.keys(modalSelections.drinks).forEach(name => {
    const item = modalSelections.drinks[name];
    if (item.count > 0) {
      selectedDrinks.push({ name, count: item.count, price: item.price });
      additionsTotal += (item.price * item.count);
    }
  });
  
  Object.keys(modalSelections.sides).forEach(name => {
    const item = modalSelections.sides[name];
    if (item.count > 0) {
      selectedSides.push({ name, count: item.count, price: item.price });
      additionsTotal += (item.price * item.count);
    }
  });

  const sizeName = modalSelections.size ? modalSelections.size.name : '';
  const sizeAdd = modalSelections.size ? modalSelections.size.priceAdd : 0;
  
  const singleItemSubtotal = currentModalItem.price + sizeAdd + additionsTotal;
  
  const cartItem = {
    cartId: `cart-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    id: currentModalItem.id,
    name: currentModalItem.name,
    category: currentModalItem.category,
    size: sizeName,
    soup: modalSelections.soup || '',
    proteins: selectedProteins,
    drinks: selectedDrinks,
    sides: selectedSides,
    singlePrice: singleItemSubtotal,
    qty: modalSelections.qty
  };
  
  const matchedIndex = cart.findIndex(item => 
    item.id === cartItem.id &&
    item.size === cartItem.size &&
    item.soup === cartItem.soup &&
    JSON.stringify(item.proteins) === JSON.stringify(cartItem.proteins) &&
    JSON.stringify(item.drinks) === JSON.stringify(cartItem.drinks) &&
    JSON.stringify(item.sides) === JSON.stringify(cartItem.sides)
  );
  
  if (matchedIndex > -1) {
    cart[matchedIndex].qty += cartItem.qty;
    showToast(`Updated quantity for ${cartItem.name}!`, "success");
  } else {
    cart.push(cartItem);
    showToast(`${cartItem.name} added to cart!`, "success");
  }

  closeCustomizerModal();
  updateCartUI();
}

/**
 * Renders the cart items list and updates subtotal & grand totals
 */
function updateCartUI() {
  elements.cartList.innerHTML = '';
  
  const cartTotalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  elements.cartCount.textContent = cartTotalQty;
  elements.cartSummaryQty.textContent = `${cartTotalQty} item${cartTotalQty === 1 ? '' : 's'}`;
  
  if (cartTotalQty > 0) {
    elements.cartCount.classList.remove('hidden');
    elements.cartEmptyState.classList.add('hidden');
    elements.cartContentWrapper.classList.remove('hidden');
  } else {
    elements.cartCount.classList.add('hidden');
    elements.cartEmptyState.classList.remove('hidden');
    elements.cartContentWrapper.classList.add('hidden');
    recalculateCartTotals();
    return;
  }
  
  cart.forEach(item => {
    const row = document.createElement('div');
    row.className = 'cart-item';
    
    const detailsArr = [];
    if (item.size) detailsArr.push(`Size: ${item.size}`);
    if (item.soup) detailsArr.push(`Soup: ${item.soup}`);
    
    if (item.proteins.length > 0) {
      detailsArr.push(`Proteins: ` + item.proteins.map(p => `${p.name} (x${p.count})`).join(', '));
    }
    if (item.drinks.length > 0) {
      detailsArr.push(`Drinks: ` + item.drinks.map(d => `${d.name} (x${d.count})`).join(', '));
    }
    if (item.sides.length > 0) {
      detailsArr.push(`Sides: ` + item.sides.map(s => `${s.name} (x${s.count})`).join(', '));
    }
    
    const details = detailsArr.join(' | ');
    
    row.innerHTML = `
      <div class="cart-item-info">
        <span class="cart-item-name">${item.name}</span>
        <span class="cart-item-details">${details}</span>
      </div>
      <div class="cart-item-price-qty">
        <div class="qty-widget">
          <button type="button" class="qty-btn btn-cart-minus" aria-label="Decrease quantity">
            <i class="ri-subtract-line"></i>
          </button>
          <span class="qty-value">${item.qty}</span>
          <button type="button" class="qty-btn btn-cart-plus" aria-label="Increase quantity">
            <i class="ri-add-line"></i>
          </button>
        </div>
        <span class="cart-item-price">₦${(item.singlePrice * item.qty).toLocaleString()}</span>
        <button type="button" class="btn-remove-cart" aria-label="Remove item">
          <i class="ri-delete-bin-line"></i>
        </button>
      </div>
    `;
    
    row.querySelector('.btn-cart-minus').addEventListener('click', () => adjustCartItemQty(item.cartId, -1));
    row.querySelector('.btn-cart-plus').addEventListener('click', () => adjustCartItemQty(item.cartId, 1));
    row.querySelector('.btn-remove-cart').addEventListener('click', () => removeCartItem(item.cartId));
    
    elements.cartList.appendChild(row);
  });
  
  recalculateCartTotals();
}

function adjustCartItemQty(cartId, delta) {
  const itemIndex = cart.findIndex(item => item.cartId === cartId);
  if (itemIndex > -1) {
    const newQty = cart[itemIndex].qty + delta;
    if (newQty > 0) {
      cart[itemIndex].qty = newQty;
    } else {
      cart.splice(itemIndex, 1);
      showToast("Item removed from cart.", "info");
    }
    updateCartUI();
  }
}

function removeCartItem(cartId) {
  cart = cart.filter(item => item.cartId !== cartId);
  showToast("Item removed from cart.", "info");
  updateCartUI();
}

/**
 * Computes subtotal, delivery zone fee, and grand total fields
 */
function recalculateCartTotals() {
  const basketSubtotal = cart.reduce((sum, item) => sum + (item.singlePrice * item.qty), 0);
  elements.summarySubtotal.textContent = `₦${basketSubtotal.toLocaleString()}`;
  elements.summaryGrandTotal.textContent = `₦${basketSubtotal.toLocaleString()}`;
}

/* ==========================================================================
   WhatsApp Dispatch Order Compilation Engine
   ========================================================================== */

function handleWhatsAppCheckout() {
  const name = elements.customerName.value.trim();
  
  if (!name) {
    showToast("Please enter your name.", "error");
    elements.customerName.focus();
    return;
  }
  
  const basketSubtotal = cart.reduce((sum, item) => sum + (item.singlePrice * item.qty), 0);
  
  let orderMsg = `*NEW ORDER - MEMORIZ CATERING*\n`;
  orderMsg += `-----------------------------------------\n`;
  orderMsg += `👤 *Customer Name:* ${name}\n`;
  orderMsg += `-----------------------------------------\n\n`;
  
  orderMsg += `🛍️ *Order Items:*\n`;
  
  cart.forEach((item, index) => {
    orderMsg += `${index + 1}. *${item.name}* (Qty: ${item.qty})\n`;
    if (item.size) {
      orderMsg += `   • Size: ${item.size}\n`;
    }
    if (item.soup) {
      orderMsg += `   • Soup: ${item.soup}\n`;
    }
    if (item.proteins.length > 0) {
      const pStr = item.proteins.map(p => `${p.name} (x${p.count})`).join(', ');
      orderMsg += `   • Proteins: ${pStr}\n`;
    }
    if (item.drinks.length > 0) {
      const dStr = item.drinks.map(d => `${d.name} (x${d.count})`).join(', ');
      orderMsg += `   • Drinks: ${dStr}\n`;
    }
    if (item.sides.length > 0) {
      const sStr = item.sides.map(s => `${s.name} (x${s.count})`).join(', ');
      orderMsg += `   • Sides: ${sStr}\n`;
    }
    orderMsg += `   • Subtotal: ₦${(item.singlePrice * item.qty).toLocaleString()}\n\n`;
  });
  
  orderMsg += `-----------------------------------------\n`;
  orderMsg += `💰 *Grand Total: ₦${basketSubtotal.toLocaleString()}*\n`;
  orderMsg += `-----------------------------------------\n`;
  orderMsg += `Thank you for ordering from Memoriz Catering! 🍲🥐`;
  
  const encodedText = encodeURIComponent(orderMsg);
  const waUrl = `https://wa.me/${TARGET_WHATSAPP_NUMBER}?text=${encodedText}`;
  
  window.open(waUrl, '_blank');
  showToast("Order compiled! Opening WhatsApp...", "success");
  
  setTimeout(() => {
    cart = [];
    elements.customerName.value = '';
    updateCartUI();
  }, 1000);
}

/* ==========================================================================
   Catering Section & Event Quote Planner Logic
   ========================================================================== */

function setupCateringLogic() {
  // Tab Switching
  elements.tabMenu.addEventListener('click', () => switchTab('menu'));
  elements.tabCatering.addEventListener('click', () => switchTab('catering'));

  // Event Type Chips
  const chips = document.querySelectorAll('#event-type-chips .chip-btn');
  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      chips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      selectedEventType = chip.getAttribute('data-value');

      if (selectedEventType === 'Other') {
        elements.customEventTypeWrapper.classList.remove('hidden');
        elements.cateringCustomEventType.focus();
      } else {
        elements.customEventTypeWrapper.classList.add('hidden');
        elements.cateringCustomEventType.value = '';
      }
    });
  });

  // Submit Quote Inquiry
  elements.cateringSubmitBtn.addEventListener('click', handleCateringSubmit);
}

function switchTab(tabName) {
  if (tabName === 'menu') {
    elements.tabMenu.classList.add('active');
    elements.tabMenu.setAttribute('aria-selected', 'true');
    elements.tabCatering.classList.remove('active');
    elements.tabCatering.setAttribute('aria-selected', 'false');

    elements.menuSection.classList.remove('hidden');
    elements.menuSection.classList.add('active');
    elements.cateringSection.classList.add('hidden');
    elements.cateringSection.classList.remove('active');
    
    // Smooth scroll to catalog
    elements.menuGrid.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else {
    elements.tabCatering.classList.add('active');
    elements.tabCatering.setAttribute('aria-selected', 'true');
    elements.tabMenu.classList.remove('active');
    elements.tabMenu.setAttribute('aria-selected', 'false');

    elements.cateringSection.classList.remove('hidden');
    elements.cateringSection.classList.add('active');
    elements.menuSection.classList.add('hidden');
    elements.menuSection.classList.remove('active');
    
    // Smooth scroll to top of catering section
    document.querySelector('.catering-info-section').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function handleCateringSubmit() {
  const guests = elements.cateringGuestCount.value.trim();
  
  if (!guests || parseInt(guests) <= 0) {
    showToast("Please enter a valid guest count.", "error");
    elements.cateringGuestCount.focus();
    return;
  }
  
  if (!selectedEventType) {
    showToast("Please choose an event type.", "error");
    return;
  }
  
  let eventType = selectedEventType;
  if (selectedEventType === 'Other') {
    const customType = elements.cateringCustomEventType.value.trim();
    if (!customType) {
      showToast("Please specify your event type.", "error");
      elements.cateringCustomEventType.focus();
      return;
    }
    eventType = customType;
  }
  
  // Get selected services
  const checkedServices = [];
  const checkboxes = document.querySelectorAll('input[name="catering-services"]:checked');
  checkboxes.forEach(cb => {
    checkedServices.push(cb.value);
  });
  
  // Compile Quote Inquiry Message
  let quoteMsg = `*CATERING INQUIRY - MEMORIZ CATERING*\n`;
  quoteMsg += `-----------------------------------------\n`;
  quoteMsg += `👥 *Estimated Guest Count:* ${guests} Guests\n`;
  quoteMsg += `🎉 *Event Type:* ${eventType}\n`;
  
  if (checkedServices.length > 0) {
    quoteMsg += `🛠️ *Additional Services Required:*\n`;
    checkedServices.forEach(srv => {
      quoteMsg += `   • ${srv}\n`;
    });
  } else {
    quoteMsg += `🛠️ *Additional Services:* None\n`;
  }
  
  quoteMsg += `-----------------------------------------\n`;
  quoteMsg += `Please contact me with a custom quote and menu suggestions! 🍲🥗`;
  
  const encodedText = encodeURIComponent(quoteMsg);
  const waUrl = `https://wa.me/${TARGET_WHATSAPP_NUMBER}?text=${encodedText}`;
  
  window.open(waUrl, '_blank');
  showToast("Inquiry compiled! Opening WhatsApp...", "success");
  
  // Reset Catering Form
  setTimeout(() => {
    elements.cateringGuestCount.value = '';
    document.querySelectorAll('#event-type-chips .chip-btn').forEach(c => c.classList.remove('active'));
    selectedEventType = '';
    elements.customEventTypeWrapper.classList.add('hidden');
    elements.cateringCustomEventType.value = '';
    document.querySelectorAll('input[name="catering-services"]').forEach(cb => cb.checked = false);
  }, 1000);
}

/* ==========================================================================
   Event Bindings & Toast Alerts
   ========================================================================== */

function setupEventListeners() {
  elements.searchInput.addEventListener('input', handleSearch);
  elements.clearSearchBtn.addEventListener('click', clearSearch);
  
  elements.modalCloseBtn.addEventListener('click', closeCustomizerModal);
  elements.modalOverlay.addEventListener('click', closeCustomizerModal);
  
  elements.modalQtyMinus.addEventListener('click', () => {
    if (modalSelections.qty > 1) {
      modalSelections.qty--;
      elements.modalQtyValue.textContent = modalSelections.qty;
      recalculateModalSubtotal();
    }
  });
  
  elements.modalQtyPlus.addEventListener('click', () => {
    modalSelections.qty++;
    elements.modalQtyValue.textContent = modalSelections.qty;
    recalculateModalSubtotal();
  });
  
  elements.modalAddToCartBtn.addEventListener('click', handleAddToCart);
  elements.whatsappOrderBtn.addEventListener('click', handleWhatsAppCheckout);
  
  elements.cartNavBtn.addEventListener('click', () => {
    const cartSec = document.getElementById('cart-section');
    if (cartSec) {
      cartSec.scrollIntoView({ behavior: 'smooth' });
    }
  });
}

/**
 * Creates a micro-feedback toast overlay
 */
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'ri-check-double-line';
  if (type === 'error') icon = 'ri-alert-line';
  if (type === 'info') icon = 'ri-information-line';
  
  toast.innerHTML = `
    <i class="${icon}"></i>
    <span>${message}</span>
  `;
  
  elements.toastContainer.appendChild(toast);
  
  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 2800);
}

// Startup Initialization
document.addEventListener('DOMContentLoaded', loadApplicationData);
