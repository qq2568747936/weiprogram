// API基础路径
const API_BASE = '/miniapp-api';

// Token管理
function getToken() {
    return localStorage.getItem('admin_token');
}

function setToken(token) {
    localStorage.setItem('admin_token', token);
}

function removeToken() {
    localStorage.removeItem('admin_token');
}

// 工具函数

// HTML 转义，防止 XSS 攻击
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showAlert(message, type = 'success') {
    const container = document.getElementById('alert-container');
    if (!container) return;
    
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.textContent = message;
    container.appendChild(alert);
    
    setTimeout(() => {
        alert.remove();
    }, 3000);
}

async function request(url, options = {}) {
    const token = getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await fetch(API_BASE + url, {
            headers,
            ...options
        });
        
        // 处理非 JSON 响应
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            throw new Error('服务器响应格式错误');
        }
        
        const data = await response.json();
        
        if (response.status === 401) {
            removeToken();
            showLoginPage();
            throw new Error(data.message || '登录已过期，请重新登录');
        }
        
        if (response.status === 429) {
            throw new Error(data.message || '请求过于频繁，请稍后再试');
        }
        
        if (!response.ok) {
            throw new Error(data.message || '请求失败');
        }
        
        return data;
    } catch (error) {
        // 网络错误处理
        if (error.name === 'TypeError' && error.message === 'Failed to fetch') {
            showAlert('网络连接失败，请检查网络', 'error');
        } else {
            showAlert(error.message, 'error');
        }
        throw error;
    }
}

// 页面切换
function showLoginPage() {
    document.getElementById('login-page').style.display = 'flex';
    document.getElementById('main-page').style.display = 'none';
}

function showMainPage() {
    document.getElementById('login-page').style.display = 'none';
    document.getElementById('main-page').style.display = 'block';
    loadCategories();
}

// 登录处理
async function handleLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    const btn = document.getElementById('login-btn');
    
    btn.disabled = true;
    btn.textContent = '登录中...';
    
    try {
        const data = await request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        
        if (data.data && data.data.token) {
            setToken(data.data.token);
            showMainPage();
        }
    } catch (error) {
        // 错误已在request中处理
    } finally {
        btn.disabled = false;
        btn.textContent = '登 录';
    }
}

// 退出登录
function handleLogout() {
    if (confirm('确定要退出登录吗？')) {
        removeToken();
        showLoginPage();
    }
}

// 检查登录状态
async function checkAuth() {
    const token = getToken();
    if (!token) {
        showLoginPage();
        return;
    }
    
    try {
        const data = await request('/auth/check');
        if (data.data && data.data.isLogin) {
            showMainPage();
        } else {
            showLoginPage();
        }
    } catch (error) {
        showLoginPage();
    }
}

// 标签页切换
function switchTab(tabName, evt) {
    // 更新按钮状态
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    // 兼容处理：优先使用传入的事件对象
    const targetBtn = evt ? evt.target : (event ? event.target : null);
    if (targetBtn) {
        targetBtn.classList.add('active');
    }
    
    // 更新内容显示
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(tabName).classList.add('active');
    
    // 加载数据
    if (tabName === 'categories') {
        loadCategories();
    } else if (tabName === 'products') {
        loadProducts();
        loadCategoriesForSelect();
    } else if (tabName === 'orders') {
        loadOrders();
    } else if (tabName === 'banners') {
        loadBanners();
    } else if (tabName === 'shop') {
        loadShopInfo();
    }
}

// ===== 分类管理 =====
async function loadCategories() {
    const container = document.getElementById('categories-list');
    container.innerHTML = '<div class="loading">加载中...</div>';
    
    try {
        const data = await request('/categories?status=');
        const categories = data.data || [];
        
        if (categories.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">暂无分类</p>';
            return;
        }
        
        const table = `
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>图标</th>
                        <th>名称</th>
                        <th>描述</th>
                        <th>排序</th>
                        <th>状态</th>
                        <th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    ${categories.map(cat => `
                        <tr>
                            <td>${escapeHtml(cat.id)}</td>
                            <td><img src="${escapeHtml(cat.icon)}" alt="${escapeHtml(cat.name)}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2260%22 height=%2260%22><rect fill=%22%23f0f0f0%22 width=%22100%%22 height=%22100%%22/><text x=%2250%%22 y=%2250%%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%23999%22>无图</text></svg>'"></td>
                            <td>${escapeHtml(cat.name)}</td>
                            <td>${escapeHtml(cat.description) || '-'}</td>
                            <td>${escapeHtml(cat.sort)}</td>
                            <td><span class="status-tag ${cat.status ? 'active' : 'inactive'}">${cat.status ? '启用' : '禁用'}</span></td>
                            <td class="actions">
                                <button class="btn btn-primary" onclick="editCategory(${parseInt(cat.id)})">编辑</button>
                                <button class="btn btn-danger" onclick="deleteCategory(${parseInt(cat.id)})">删除</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        container.innerHTML = table;
    } catch (error) {
        container.innerHTML = '<p style="text-align: center; color: #ff4d4f; padding: 40px;">加载失败，请刷新重试</p>';
    }
}

async function saveCategory(event) {
    event.preventDefault();
    
    const id = document.getElementById('category-id').value;
    const data = {
        name: document.getElementById('category-name').value,
        icon: document.getElementById('category-icon').value,
        description: document.getElementById('category-description').value,
        sort: parseInt(document.getElementById('category-sort').value) || 0,
        status: document.getElementById('category-status').checked ? 1 : 0
    };
    
    try {
        if (id) {
            await request(`/categories/${id}`, {
                method: 'PUT',
                body: JSON.stringify(data)
            });
            showAlert('分类更新成功');
        } else {
            await request('/categories', {
                method: 'POST',
                body: JSON.stringify(data)
            });
            showAlert('分类添加成功');
        }
        
        resetCategoryForm();
        loadCategories();
    } catch (error) {
        // 错误已在request中处理
    }
}

async function editCategory(id) {
    try {
        const data = await request(`/categories/${id}`);
        const category = data.data;
        
        document.getElementById('category-id').value = category.id;
        document.getElementById('category-name').value = category.name;
        document.getElementById('category-icon').value = category.icon;
        document.getElementById('category-description').value = category.description || '';
        document.getElementById('category-sort').value = category.sort;
        document.getElementById('category-status').checked = category.status === 1;
        
        document.getElementById('category-form').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        // 错误已在request中处理
    }
}

async function deleteCategory(id) {
    if (!confirm('确定要删除此分类吗？删除分类会同时删除该分类下的所有商品。')) {
        return;
    }
    
    try {
        await request(`/categories/${id}`, { method: 'DELETE' });
        showAlert('分类删除成功');
        loadCategories();
    } catch (error) {
        // 错误已在request中处理
    }
}

function resetCategoryForm() {
    document.getElementById('category-form').reset();
    document.getElementById('category-id').value = '';
    document.getElementById('category-status').checked = true;
}

// ===== 商品管理 =====

// 存储当前商品的细节图列表
let currentDetailImages = [];

// 预览主图（输入URL时）
function previewMainImage(url) {
    const preview = document.getElementById('main-image-preview');
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
        preview.innerHTML = `<img src="${escapeHtml(url)}" alt="主图" onerror="this.style.display='none'">`;
    } else {
        preview.innerHTML = '';
    }
}

// 上传主图
async function uploadMainImage(input) {
    if (!input.files || !input.files[0]) return;
    
    const file = input.files[0];
    if (file.size > 5 * 1024 * 1024) {
        showAlert('图片大小不能超过5MB', 'error');
        return;
    }
    
    const formData = new FormData();
    formData.append('image', file);
    
    try {
        const token = getToken();
        const response = await fetch(API_BASE + '/upload/image', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });
        
        const data = await response.json();
        if (data.code === 200 && data.data && data.data.url) {
            document.getElementById('product-image').value = data.data.url;
            document.getElementById('main-image-preview').innerHTML = 
                `<img src="${escapeHtml(data.data.url)}" alt="主图">`;
            showAlert('主图上传成功');
        } else {
            showAlert(data.message || '上传失败', 'error');
        }
    } catch (error) {
        showAlert('上传失败：' + error.message, 'error');
    }
    
    input.value = '';
}

// 上传细节图
async function uploadDetailImages(input) {
    if (!input.files || input.files.length === 0) return;
    
    const files = Array.from(input.files);
    const remainingSlots = 10 - currentDetailImages.length;
    
    if (files.length > remainingSlots) {
        showAlert(`最多还能上传${remainingSlots}张图片`, 'error');
        return;
    }
    
    for (const file of files) {
        if (file.size > 5 * 1024 * 1024) {
            showAlert(`图片 ${file.name} 超过5MB，已跳过`, 'error');
            continue;
        }
        
        const formData = new FormData();
        formData.append('image', file);
        
        try {
            const token = getToken();
            const response = await fetch(API_BASE + '/upload/image', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });
            
            const data = await response.json();
            if (data.code === 200 && data.data && data.data.url) {
                currentDetailImages.push(data.data.url);
            } else {
                showAlert(data.message || '上传失败', 'error');
            }
        } catch (error) {
            showAlert('上传失败：' + error.message, 'error');
        }
    }
    
    updateDetailImagesPreview();
    showAlert('细节图上传完成');
    input.value = '';
}

// 更新细节图预览
function updateDetailImagesPreview() {
    const container = document.getElementById('detail-images-preview');
    container.innerHTML = currentDetailImages.map((url, index) => `
        <div class="upload-preview-item">
            <img src="${escapeHtml(url)}" alt="细节图${index + 1}">
            <button type="button" class="remove-btn" onclick="removeDetailImage(${index})">×</button>
        </div>
    `).join('');
    
    document.getElementById('product-images').value = JSON.stringify(currentDetailImages);
}

// 删除细节图
function removeDetailImage(index) {
    currentDetailImages.splice(index, 1);
    updateDetailImagesPreview();
}

// 通过URL添加细节图
function addDetailImageByUrl() {
    const input = document.getElementById('detail-image-url');
    const url = input.value.trim();
    
    if (!url) {
        showAlert('请输入图片URL', 'error');
        return;
    }
    
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        showAlert('请输入有效的图片URL', 'error');
        return;
    }
    
    if (currentDetailImages.length >= 10) {
        showAlert('最多只能添加10张细节图', 'error');
        return;
    }
    
    if (currentDetailImages.includes(url)) {
        showAlert('该图片已添加', 'error');
        return;
    }
    
    currentDetailImages.push(url);
    updateDetailImagesPreview();
    input.value = '';
    showAlert('细节图添加成功');
}

async function loadProducts() {
    const container = document.getElementById('products-list');
    container.innerHTML = '<div class="loading">加载中...</div>';
    
    try {
        const data = await request('/products?limit=100&status=');
        const products = data.data || [];
        
        if (products.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">暂无商品</p>';
            return;
        }
        
        const table = `
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>图片</th>
                        <th>名称</th>
                        <th>分类</th>
                        <th>价格</th>
                        <th>库存</th>
                        <th>销量</th>
                        <th>状态</th>
                        <th>标签</th>
                        <th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    ${products.map(product => `
                        <tr>
                            <td>${escapeHtml(product.id)}</td>
                            <td><img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2260%22 height=%2260%22><rect fill=%22%23f0f0f0%22 width=%22100%%22 height=%22100%%22/><text x=%2250%%22 y=%2250%%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%23999%22>无图</text></svg>'"></td>
                            <td>${escapeHtml(product.name)}</td>
                            <td>${escapeHtml(product.categoryName) || '-'}</td>
                            <td>¥${escapeHtml(product.price)}${product.originalPrice ? `<br><s style="color:#999;font-size:12px">¥${escapeHtml(product.originalPrice)}</s>` : ''}</td>
                            <td>${escapeHtml(product.stock)}</td>
                            <td>${escapeHtml(product.sales) || 0}</td>
                            <td><span class="status-tag ${product.status ? 'active' : 'inactive'}">${product.status ? '上架' : '下架'}</span></td>
                            <td>
                                ${product.isRecommend ? '<span class="status-tag active">推荐</span>' : ''}
                                ${product.isHot ? '<span class="status-tag" style="background:#fff7e6;color:#fa8c16">热销</span>' : ''}
                                ${product.isNew ? '<span class="status-tag" style="background:#e6f7ff;color:#1890ff">新品</span>' : ''}
                            </td>
                            <td class="actions">
                                <button class="btn btn-primary" onclick="editProduct(${parseInt(product.id)})">编辑</button>
                                <button class="btn btn-danger" onclick="deleteProduct(${parseInt(product.id)})">删除</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        container.innerHTML = table;
    } catch (error) {
        container.innerHTML = '<p style="text-align: center; color: #ff4d4f; padding: 40px;">加载失败，请刷新重试</p>';
    }
}

async function loadCategoriesForSelect() {
    try {
        const data = await request('/categories');
        const categories = data.data || [];
        
        const select = document.getElementById('product-category');
        select.innerHTML = '<option value="">请选择分类</option>' + 
            categories.map(cat => `<option value="${cat.id}">${cat.name}</option>`).join('');
    } catch (error) {
        // 错误已在request中处理
    }
}

async function saveProduct(event) {
    event.preventDefault();
    
    const mainImage = document.getElementById('product-image').value;
    if (!mainImage) {
        showAlert('请上传商品主图', 'error');
        return;
    }
    
    const id = document.getElementById('product-id').value;
    const data = {
        categoryId: parseInt(document.getElementById('product-category').value),
        name: document.getElementById('product-name').value,
        image: mainImage,
        images: currentDetailImages.length > 0 ? currentDetailImages : null,
        price: parseFloat(document.getElementById('product-price').value),
        originalPrice: document.getElementById('product-original-price').value ? parseFloat(document.getElementById('product-original-price').value) : null,
        unit: document.getElementById('product-unit').value,
        stock: parseInt(document.getElementById('product-stock').value) || 0,
        sales: parseInt(document.getElementById('product-sales').value) || 0,
        origin: document.getElementById('product-origin').value,
        spec: document.getElementById('product-spec').value,
        sort: parseInt(document.getElementById('product-sort').value) || 0,
        description: document.getElementById('product-description').value,
        status: document.getElementById('product-status').checked ? 1 : 0,
        isRecommend: document.getElementById('product-recommend').checked ? 1 : 0,
        isHot: document.getElementById('product-hot').checked ? 1 : 0,
        isNew: document.getElementById('product-new').checked ? 1 : 0
    };
    
    try {
        if (id) {
            await request(`/products/${id}`, {
                method: 'PUT',
                body: JSON.stringify(data)
            });
            showAlert('商品更新成功');
        } else {
            await request('/products', {
                method: 'POST',
                body: JSON.stringify(data)
            });
            showAlert('商品添加成功');
        }
        
        resetProductForm();
        loadProducts();
    } catch (error) {
        // 错误已在request中处理
    }
}

async function editProduct(id) {
    try {
        const data = await request(`/products/${id}`);
        const product = data.data;
        
        document.getElementById('product-id').value = product.id;
        document.getElementById('product-category').value = product.categoryId;
        document.getElementById('product-name').value = product.name;
        document.getElementById('product-image').value = product.image;
        document.getElementById('product-price').value = product.price;
        document.getElementById('product-original-price').value = product.originalPrice || '';
        document.getElementById('product-unit').value = product.unit;
        document.getElementById('product-stock').value = product.stock;
        document.getElementById('product-sales').value = product.sales || 0;
        document.getElementById('product-origin').value = product.origin || '';
        document.getElementById('product-spec').value = product.spec || '';
        document.getElementById('product-sort').value = product.sort || 0;
        document.getElementById('product-description').value = product.description || '';
        document.getElementById('product-status').checked = product.status === 1;
        document.getElementById('product-recommend').checked = product.isRecommend === 1;
        document.getElementById('product-hot').checked = product.isHot === 1;
        document.getElementById('product-new').checked = product.isNew === 1;
        
        // 显示主图预览
        if (product.image) {
            document.getElementById('main-image-preview').innerHTML = 
                `<img src="${escapeHtml(product.image)}" alt="主图" onerror="this.style.display='none'">`;
        }
        
        // 加载细节图
        currentDetailImages = product.images || [];
        updateDetailImagesPreview();
        
        document.getElementById('product-form').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        // 错误已在request中处理
    }
}

async function deleteProduct(id) {
    if (!confirm('确定要删除此商品吗？')) {
        return;
    }
    
    try {
        await request(`/products/${id}`, { method: 'DELETE' });
        showAlert('商品删除成功');
        loadProducts();
    } catch (error) {
        // 错误已在request中处理
    }
}

function resetProductForm() {
    document.getElementById('product-form').reset();
    document.getElementById('product-id').value = '';
    document.getElementById('product-image').value = '';
    document.getElementById('product-status').checked = true;
    document.getElementById('main-image-preview').innerHTML = '';
    document.getElementById('detail-image-url').value = '';
    currentDetailImages = [];
    updateDetailImagesPreview();
}

// ===== 轮播图管理 =====
async function loadBanners() {
    const container = document.getElementById('banners-list');
    container.innerHTML = '<div class="loading">加载中...</div>';
    
    try {
        const data = await request('/banners?status=');
        const banners = data.data || [];
        
        if (banners.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">暂无轮播图</p>';
            return;
        }
        
        const linkTypeMap = {
            'none': '无跳转',
            'product': '商品详情',
            'category': '商品分类',
            'page': '页面',
            'url': '外链'
        };
        
        const table = `
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>图片</th>
                        <th>标题</th>
                        <th>跳转类型</th>
                        <th>关联ID</th>
                        <th>排序</th>
                        <th>状态</th>
                        <th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    ${banners.map(banner => `
                        <tr>
                            <td>${escapeHtml(banner.id)}</td>
                            <td><img src="${escapeHtml(banner.image)}" alt="${escapeHtml(banner.title)}" style="max-width:120px" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22120%22 height=%2260%22><rect fill=%22%23f0f0f0%22 width=%22100%%22 height=%22100%%22/><text x=%2250%%22 y=%2250%%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%23999%22>无图</text></svg>'"></td>
                            <td>${escapeHtml(banner.title) || '-'}</td>
                            <td>${linkTypeMap[banner.linkType] || '-'}</td>
                            <td>${escapeHtml(banner.linkId) || '-'}</td>
                            <td>${escapeHtml(banner.sort)}</td>
                            <td><span class="status-tag ${banner.status ? 'active' : 'inactive'}">${banner.status ? '启用' : '禁用'}</span></td>
                            <td class="actions">
                                <button class="btn btn-primary" onclick="editBanner(${parseInt(banner.id)})">编辑</button>
                                <button class="btn btn-danger" onclick="deleteBanner(${parseInt(banner.id)})">删除</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        container.innerHTML = table;
    } catch (error) {
        container.innerHTML = '<p style="text-align: center; color: #ff4d4f; padding: 40px;">加载失败，请刷新重试</p>';
    }
}

async function saveBanner(event) {
    event.preventDefault();
    
    const id = document.getElementById('banner-id').value;
    const data = {
        image: document.getElementById('banner-image').value,
        title: document.getElementById('banner-title').value,
        linkType: document.getElementById('banner-link-type').value,
        linkId: document.getElementById('banner-link-id').value ? parseInt(document.getElementById('banner-link-id').value) : null,
        sort: parseInt(document.getElementById('banner-sort').value) || 0,
        status: document.getElementById('banner-status').checked ? 1 : 0
    };
    
    try {
        if (id) {
            await request(`/banners/${id}`, {
                method: 'PUT',
                body: JSON.stringify(data)
            });
            showAlert('轮播图更新成功');
        } else {
            await request('/banners', {
                method: 'POST',
                body: JSON.stringify(data)
            });
            showAlert('轮播图添加成功');
        }
        
        resetBannerForm();
        loadBanners();
    } catch (error) {
        // 错误已在request中处理
    }
}

async function editBanner(id) {
    try {
        const data = await request(`/banners/${id}`);
        const banner = data.data;
        
        document.getElementById('banner-id').value = banner.id;
        document.getElementById('banner-image').value = banner.image;
        document.getElementById('banner-title').value = banner.title || '';
        document.getElementById('banner-link-type').value = banner.linkType || 'none';
        document.getElementById('banner-link-id').value = banner.linkId || '';
        document.getElementById('banner-sort').value = banner.sort;
        document.getElementById('banner-status').checked = banner.status === 1;
        
        document.getElementById('banner-form').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        // 错误已在request中处理
    }
}

async function deleteBanner(id) {
    if (!confirm('确定要删除此轮播图吗？')) {
        return;
    }
    
    try {
        await request(`/banners/${id}`, { method: 'DELETE' });
        showAlert('轮播图删除成功');
        loadBanners();
    } catch (error) {
        // 错误已在request中处理
    }
}

function resetBannerForm() {
    document.getElementById('banner-form').reset();
    document.getElementById('banner-id').value = '';
    document.getElementById('banner-status').checked = true;
}

// ===== 订单管理 =====
const ORDER_STATUS_MAP = {
    0: { text: '待确认', class: 'pending' },
    1: { text: '已确认', class: 'confirmed' },
    2: { text: '配送中', class: 'delivering' },
    3: { text: '已完成', class: 'completed' },
    4: { text: '已取消', class: 'cancelled' }
};

async function loadOrders() {
    const container = document.getElementById('orders-list');
    container.innerHTML = '<div class="loading">加载中...</div>';
    
    try {
        const statusFilter = document.getElementById('order-status-filter').value;
        const url = statusFilter ? `/orders/admin/list?status=${statusFilter}` : '/orders/admin/list';
        const data = await request(url);
        const orders = data.data || [];
        
        if (orders.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">暂无订单</p>';
            return;
        }
        
        const table = `
            <table>
                <thead>
                    <tr>
                        <th>订单号</th>
                        <th>商品</th>
                        <th>金额</th>
                        <th>收货人</th>
                        <th>电话</th>
                        <th>地址</th>
                        <th>状态</th>
                        <th>下单时间</th>
                        <th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    ${orders.map(order => `
                        <tr>
                            <td style="font-size:12px">${escapeHtml(order.orderNo)}</td>
                            <td style="max-width:200px">
                                ${order.items ? order.items.map(item => 
                                    `<div style="font-size:12px;margin:2px 0">${escapeHtml(item.productName)} x${item.quantity}</div>`
                                ).join('') : '-'}
                            </td>
                            <td style="color:#ff4d4f;font-weight:bold">¥${escapeHtml(order.totalAmount)}</td>
                            <td>${escapeHtml(order.receiverName)}</td>
                            <td>${escapeHtml(order.receiverPhone)}</td>
                            <td style="max-width:150px;font-size:12px">${escapeHtml(order.receiverAddress)}</td>
                            <td><span class="status-tag order-status-${order.status}">${ORDER_STATUS_MAP[order.status]?.text || '未知'}</span></td>
                            <td style="font-size:12px">${formatDate(order.createdAt)}</td>
                            <td class="actions">
                                ${getOrderActions(order)}
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        
        container.innerHTML = table;
    } catch (error) {
        container.innerHTML = '<p style="text-align: center; color: #ff4d4f; padding: 40px;">加载失败，请刷新重试</p>';
    }
}

function getOrderActions(order) {
    const status = order.status;
    let actions = '';
    
    if (status === 0) {
        actions += `<button class="btn btn-primary" onclick="updateOrderStatus(${order.id}, 1)">确认</button>`;
        actions += `<button class="btn btn-danger" onclick="updateOrderStatus(${order.id}, 4)">取消</button>`;
    } else if (status === 1) {
        actions += `<button class="btn btn-primary" onclick="updateOrderStatus(${order.id}, 2)">配送</button>`;
    } else if (status === 2) {
        actions += `<button class="btn btn-primary" onclick="updateOrderStatus(${order.id}, 3)">完成</button>`;
    }
    
    return actions || '<span style="color:#999">-</span>';
}

async function updateOrderStatus(orderId, status) {
    const statusText = ORDER_STATUS_MAP[status]?.text || '未知';
    if (!confirm(`确定要将订单状态更新为"${statusText}"吗？`)) {
        return;
    }
    
    try {
        await request(`/orders/admin/${orderId}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status })
        });
        showAlert(`订单状态已更新为：${statusText}`);
        loadOrders();
    } catch (error) {
        // 错误已在request中处理
    }
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hour}:${minute}`;
}

// ===== 店铺设置 =====
async function loadShopInfo() {
    try {
        const data = await request('/shop');
        const shop = data.data;
        
        if (shop) {
            document.getElementById('shop-name').value = shop.name || '';
            document.getElementById('shop-logo').value = shop.logo || '';
            document.getElementById('shop-phone').value = shop.phone || '';
            document.getElementById('shop-wechat').value = shop.wechat || '';
            document.getElementById('shop-address').value = shop.address || '';
            document.getElementById('shop-hours').value = shop.businessHours || '';
            document.getElementById('shop-description').value = shop.description || '';
            document.getElementById('shop-notice').value = shop.notice || '';
        }
    } catch (error) {
        // 错误已在request中处理
    }
}

async function saveShop(event) {
    event.preventDefault();
    
    const data = {
        name: document.getElementById('shop-name').value,
        logo: document.getElementById('shop-logo').value,
        phone: document.getElementById('shop-phone').value,
        wechat: document.getElementById('shop-wechat').value,
        address: document.getElementById('shop-address').value,
        businessHours: document.getElementById('shop-hours').value,
        description: document.getElementById('shop-description').value,
        notice: document.getElementById('shop-notice').value
    };
    
    try {
        await request('/shop', {
            method: 'PUT',
            body: JSON.stringify(data)
        });
        showAlert('店铺信息保存成功');
    } catch (error) {
        // 错误已在request中处理
    }
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
});
