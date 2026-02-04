<template>
  <div class="container">
    <div class="header">
      <h1>猪猪养鸡</h1>
      <p>实时基金估值追踪</p>
    </div>

    <div class="summary">
      <div class="summary-grid">
        <div class="summary-item">
          <h3>总成本</h3>
          <div class="value">{{ summary.totalCost }}</div>
        </div>
        <div class="summary-item">
          <h3>当前市值</h3>
          <div class="value">{{ summary.totalCurrent }}</div>
        </div>
        <div class="summary-item">
          <h3>总收益</h3>
          <div class="value" :class="parseFloat(summary.totalEarnings) >= 0 ? 'positive' : 'negative'">
            {{ summary.totalEarnings }}
          </div>
        </div>
        <div class="summary-item">
          <h3>收益率</h3>
          <div class="value" :class="parseFloat(summary.totalEarningsRate) >= 0 ? 'positive' : 'negative'">
            {{ summary.totalEarningsRate }}%
          </div>
        </div>
      </div>
    </div>

    <div class="tabs">
      <button class="tab" :class="{ active: activeTab === 'search' }" @click="activeTab = 'search'">
        查询
      </button>
      <button class="tab" :class="{ active: activeTab === 'portfolio' }" @click="activeTab = 'portfolio'">
        持仓
      </button>
      <button class="tab" :class="{ active: activeTab === 'favorites' }" @click="activeTab = 'favorites'">
        收藏
      </button>
    </div>

    <div v-if="error" class="error">
      {{ error }}
    </div>

    <div class="card" v-if="activeTab === 'search'">
      <div class="search-box">
        <input
          v-model="searchCode"
          type="text"
          placeholder="输入基金代码"
          @keyup.enter="searchFund"
        >
        <button @click="searchFund">查询</button>
      </div>

      <div v-if="searchResult" class="fund-item">
        <div class="fund-header">
          <div>
            <h3>{{ searchResult.name }}</h3>
            <span class="code">{{ searchResult.code }}</span>
          </div>
          <button class="action-btn add-btn" @click="addToPosition(searchResult)">
            添加持仓
          </button>
        </div>
        <div class="fund-info">
          <div class="fund-info-item">
            <label>当前估值</label>
            <span>{{ searchResult.unitValue }}</span>
          </div>
          <div class="fund-info-item">
            <label>日涨跌幅</label>
            <span :class="searchResult.dayValue >= 0 ? 'positive' : 'negative'">
              {{ searchResult.dayValue >= 0 ? '+' : '' }}{{ searchResult.dayValue }}%
            </span>
          </div>
          <div class="fund-info-item">
            <label>最新净值</label>
            <span>{{ searchResult.netValue }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="card" v-if="activeTab === 'portfolio'">
      <div v-if="loading" class="loading">加载中...</div>
      <div v-else class="fund-list">
        <div v-for="fund in portfolio" :key="fund.id" class="fund-item">
          <div class="fund-header">
            <div>
              <h3>{{ fund.fund_name }}</h3>
              <span class="code">{{ fund.fund_code }}</span>
            </div>
            <div class="header-actions">
              <button class="action-btn edit-btn" @click="openEditPosition(fund)">
                编辑
              </button>
              <button class="action-btn delete-btn" @click="deletePosition(fund.id)">
                删除
              </button>
            </div>
          </div>
          <div class="fund-info">
            <div class="fund-info-item">
              <label>持有份额</label>
              <span>{{ fund.shares }}</span>
            </div>
            <div class="fund-info-item">
              <label>成本单价</label>
              <span>{{ fund.cost_price }}</span>
            </div>
            <div class="fund-info-item">
              <label>当前价格</label>
              <span>{{ fund.currentPrice.toFixed(4) }}</span>
            </div>
            <div class="fund-info-item">
              <label>成本金额</label>
              <span>{{ fund.costAmount.toFixed(2) }}</span>
            </div>
            <div class="fund-info-item">
              <label>当前市值</label>
              <span>{{ fund.currentAmount.toFixed(2) }}</span>
            </div>
            <div class="fund-info-item">
              <label>收益</label>
              <span :class="fund.earnings >= 0 ? 'positive' : 'negative'">
                {{ fund.earnings >= 0 ? '+' : '' }}{{ fund.earnings.toFixed(2) }}
              </span>
            </div>
            <div class="fund-info-item">
              <label>收益率</label>
              <span :class="fund.earningsRate >= 0 ? 'positive' : 'negative'">
                {{ fund.earningsRate >= 0 ? '+' : '' }}{{ fund.earningsRate }}%
              </span>
            </div>
            <div class="fund-info-item">
              <label>日涨跌</label>
              <span :class="fund.dayChange >= 0 ? 'positive' : 'negative'">
                {{ fund.dayChange >= 0 ? '+' : '' }}{{ fund.dayChange }}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card" v-if="activeTab === 'favorites'">
      <div v-if="favorites.length === 0" class="loading">暂无收藏</div>
      <div v-else class="fund-list">
        <div v-for="fav in favorites" :key="fav.id" class="fund-item">
          <div class="fund-header">
            <div>
              <h3>{{ fav.fund_name }}</h3>
              <span class="code">{{ fav.fund_code }}</span>
            </div>
            <button class="action-btn delete-btn" @click="removeFromFavorites(fav.fund_code)">
              移除
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="modal" v-if="showAddModal" @click.self="closeModal">
      <div class="modal-content">
        <h2>添加持仓</h2>
        <div class="form-group">
          <label>基金代码</label>
          <input v-model="addModalData.fund_code" type="text" readonly>
        </div>
        <div class="form-group">
          <label>基金名称</label>
          <input v-model="addModalData.fund_name" type="text" readonly>
        </div>
        <div class="form-group">
          <label>持有份额</label>
          <input v-model.number="addModalData.shares" type="number" placeholder="输入份额" step="0.01">
        </div>
        <div class="form-group">
          <label>成本单价</label>
          <input v-model.number="addModalData.cost_price" type="number" placeholder="输入成本单价" step="0.0001">
        </div>
        <div class="modal-actions">
          <button class="cancel-btn" @click="closeModal">取消</button>
          <button class="confirm-btn" @click="confirmAddPosition">确定</button>
        </div>
      </div>
    </div>

    <div class="modal" v-if="showEditModal" @click.self="closeEditModal">
      <div class="modal-content">
        <h2>编辑持仓</h2>
        <div class="form-group">
          <label>基金代码</label>
          <input v-model="editModalData.fund_code" type="text" readonly>
        </div>
        <div class="form-group">
          <label>基金名称</label>
          <input v-model="editModalData.fund_name" type="text" readonly>
        </div>
        <div class="form-group">
          <label>持有份额</label>
          <input v-model.number="editModalData.shares" type="number" step="0.01">
        </div>
        <div class="form-group">
          <label>成本单价</label>
          <input v-model.number="editModalData.cost_price" type="number" step="0.0001">
        </div>
        <div class="modal-actions">
          <button class="cancel-btn" @click="closeEditModal">取消</button>
          <button class="confirm-btn" @click="confirmEditPosition">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import axios from 'axios';

const activeTab = ref('search');
const searchCode = ref('');
const searchResult = ref(null);
const error = ref('');
const loading = ref(false);
const portfolio = ref([]);
const favorites = ref([]);
const summary = ref({
  totalCost: '0.00',
  totalCurrent: '0.00',
  totalEarnings: '0.00',
  totalEarningsRate: '0.00'
});

const showAddModal = ref(false);
const showEditModal = ref(false);
const addModalData = ref({
  fund_code: '',
  fund_name: '',
  shares: '',
  cost_price: ''
});
const editModalData = ref({
  id: null,
  fund_code: '',
  fund_name: '',
  shares: '',
  cost_price: ''
});

let refreshInterval = null;

async function searchFund() {
  if (!searchCode.value.trim()) {
    error.value = '请输入基金代码';
    return;
  }

  try {
    error.value = '';
    const response = await axios.get(`/api/fund/${searchCode.value.trim()}`);
    searchResult.value = response.data;
  } catch (err) {
    error.value = err.response?.data?.error || '查询失败，请检查基金代码';
    searchResult.value = null;
  }
}

function addToPosition(fund) {
  addModalData.value = {
    fund_code: fund.code,
    fund_name: fund.name,
    shares: '',
    cost_price: ''
  };
  showAddModal.value = true;
}

async function confirmAddPosition() {
  if (!addModalData.value.shares || !addModalData.value.cost_price) {
    error.value = '请填写完整信息';
    return;
  }

  try {
    error.value = '';
    await axios.post('/api/positions', addModalData.value);
    closeModal();
    await loadPortfolio();
    activeTab.value = 'portfolio';
  } catch (err) {
    error.value = '添加持仓失败: ' + (err.response?.data?.error || err.message);
  }
}

function openEditPosition(fund) {
  editModalData.value = {
    id: fund.id,
    fund_code: fund.fund_code,
    fund_name: fund.fund_name,
    shares: fund.shares,
    cost_price: fund.cost_price
  };
  showEditModal.value = true;
}

async function confirmEditPosition() {
  if (!editModalData.value.shares || !editModalData.value.cost_price) {
    error.value = '请填写完整信息';
    return;
  }

  try {
    error.value = '';
    await axios.put(`/api/positions/${editModalData.value.id}`, {
      shares: editModalData.value.shares,
      cost_price: editModalData.value.cost_price
    });
    closeEditModal();
    await loadPortfolio();
  } catch (err) {
    error.value = '更新持仓失败: ' + (err.response?.data?.error || err.message);
  }
}

function closeModal() {
  showAddModal.value = false;
  addModalData.value = {
    fund_code: '',
    fund_name: '',
    shares: '',
    cost_price: ''
  };
}

function closeEditModal() {
  showEditModal.value = false;
  editModalData.value = {
    id: null,
    fund_code: '',
    fund_name: '',
    shares: '',
    cost_price: ''
  };
}

async function deletePosition(id) {
  if (!confirm('确定要删除这个持仓吗？')) {
    return;
  }
  try {
    await axios.delete(`/api/positions/${id}`);
    await loadPortfolio();
  } catch (err) {
    error.value = '删除失败';
  }
}

async function addToFavorites(fund) {
  try {
    await axios.post('/api/favorites', {
      fund_code: fund.code,
      fund_name: fund.name
    });
    await loadFavorites();
  } catch (err) {
    error.value = '添加收藏失败';
  }
}

async function removeFromFavorites(code) {
  try {
    await axios.delete(`/api/favorites/${code}`);
    await loadFavorites();
  } catch (err) {
    error.value = '移除收藏失败';
  }
}

async function loadPortfolio() {
  try {
    loading.value = true;
    const response = await axios.get('/api/portfolio');
    portfolio.value = response.data.portfolio;
    summary.value = response.data.summary;
  } catch (err) {
    error.value = '加载持仓失败';
  } finally {
    loading.value = false;
  }
}

async function loadFavorites() {
  try {
    const response = await axios.get('/api/favorites');
    favorites.value = response.data;
  } catch (err) {
    error.value = '加载收藏失败';
  }
}

onMounted(() => {
  loadPortfolio();
  loadFavorites();
  refreshInterval = setInterval(() => {
    if (activeTab.value === 'portfolio') {
      loadPortfolio();
    }
  }, 60000);
});

onUnmounted(() => {
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
});
</script>
