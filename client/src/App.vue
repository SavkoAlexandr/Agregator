<script setup>
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { io } from "socket.io-client";
import { api, getToken } from "./api";

const API_BASE = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
const EMPTY_AD = {
  title: "",
  description: "",
  category: "",
  city: "",
  price: "",
  condition: "used",
  contactName: "",
  contactPhone: "",
  imageUrl: "",
  isActive: true,
};

const token = ref(getToken());
const route = useRoute();
const router = useRouter();
const user = ref(JSON.parse(localStorage.getItem("user") || "null"));
const authMode = ref("login");
const authForm = reactive({ name: "", email: "", password: "" });
const ads = ref([]);
const adForm = reactive({ ...EMPTY_AD });
const editingId = ref(null);
const filters = reactive({
  category: "",
  city: "",
  condition: "",
  isActive: "",
  minPrice: "",
  maxPrice: "",
  search: "",
  sortBy: "createdAt",
  order: "desc",
});
const error = ref("");

let socket = null;

const conditionLabels = {
  new: "Новое",
  used: "Б/у",
};
//
const queryString = computed(() => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const query = params.toString();
  return query ? `?${query}` : "";
});

const selectedAdId = computed(() => route.params.id || "");
const selectedAd = computed(
  () => ads.value.find((ad) => ad._id === selectedAdId.value) || null,
);
const isMyAdsPage = computed(() => route.path === "/my-ads");
const headerTitle = computed(() => {
  if (selectedAdId.value)
    return selectedAd.value ? "Объявление" : "Объявление не найдено";
  return isMyAdsPage.value ? "Мои объявления" : "Агрегатор объявлений";
});
const headerSubtitle = computed(() => {
  if (selectedAd.value?.title) return selectedAd.value.title;
  if (isMyAdsPage.value) return "Управляйте своими объявлениями";
  return "Создавайте, фильтруйте и редактируйте объявления";
});

async function loadAds() {
  if (!token.value) return;
  try {
    const data = await api.getAds(queryString.value);
    ads.value = data;
  } catch (err) {
    error.value = err.message;
  }
}

function connectSocket() {
  if (!token.value) return;
  if (socket) socket.disconnect();
  socket = io(API_BASE, { auth: { token: token.value } });
  socket.on("ad:created", loadAds);
  socket.on("ad:updated", loadAds);
  socket.on("ad:deleted", loadAds);
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  try {
    const action = authMode.value === "login" ? api.login : api.register;
    const payload =
      authMode.value === "login"
        ? { email: authForm.email, password: authForm.password }
        : {
            name: authForm.name,
            email: authForm.email,
            password: authForm.password,
          };
    const result = await action(payload);
    localStorage.setItem("token", result.token);
    localStorage.setItem("user", JSON.stringify(result.user));
    token.value = result.token;
    user.value = result.user;
    error.value = "";
  } catch (err) {
    error.value = err.message;
  }
}

function logout() {
  const shouldLogout = window.confirm("Вы точно хотите выйти из аккаунта?");
  if (!shouldLogout) return;

  localStorage.removeItem("token");
  localStorage.removeItem("user");
  token.value = null;
  user.value = null;
  ads.value = [];
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

function resetAdForm() {
  adForm.title = EMPTY_AD.title;
  adForm.description = EMPTY_AD.description;
  adForm.category = EMPTY_AD.category;
  adForm.city = EMPTY_AD.city;
  adForm.price = EMPTY_AD.price;
  adForm.condition = EMPTY_AD.condition;
  adForm.contactName = EMPTY_AD.contactName;
  adForm.contactPhone = EMPTY_AD.contactPhone;
  adForm.imageUrl = EMPTY_AD.imageUrl;
  adForm.isActive = EMPTY_AD.isActive;
}

function handleImageChange(event) {
  const file = event.target.files?.[0];
  if (!file) {
    adForm.imageUrl = "";
    return;
  }

  if (!file.type.startsWith("image/")) {
    error.value = "Можно загружать только изображения";
    return;
  }

  const maxSizeBytes = 2 * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    error.value = "Размер фото не должен превышать 2 МБ";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    adForm.imageUrl = String(reader.result || "");
    error.value = "";
  };
  reader.onerror = () => {
    error.value = "Не удалось прочитать файл";
  };
  reader.readAsDataURL(file);
}

async function submitAd(event) {
  event.preventDefault();
  const payload = {
    title: adForm.title,
    description: adForm.description,
    category: adForm.category,
    city: adForm.city,
    price: Number(adForm.price),
    condition: adForm.condition,
    contactName: adForm.contactName,
    contactPhone: adForm.contactPhone,
    imageUrl: adForm.imageUrl,
    isActive: adForm.isActive,
  };

  try {
    if (editingId.value) {
      await api.updateAd(editingId.value, payload);
    } else {
      await api.createAd(payload);
    }
    resetAdForm();
    editingId.value = null;
    await loadAds();
    error.value = "";
  } catch (err) {
    error.value = err.message;
  }
}

async function removeAd(id) {
  try {
    await api.deleteAd(id);
    await loadAds();
  } catch (err) {
    error.value = err.message;
  }
}

function startEdit(ad) {
  editingId.value = ad._id;
  adForm.title = ad.title;
  adForm.description = ad.description || "";
  adForm.category = ad.category;
  adForm.city = ad.city;
  adForm.price = String(ad.price ?? "");
  adForm.condition = ad.condition;
  adForm.contactName = ad.contactName;
  adForm.contactPhone = ad.contactPhone;
  adForm.imageUrl = ad.imageUrl || "";
  adForm.isActive = ad.isActive;
}

function goToAdsList() {
  router.push("/");
}

function goToMyAds() {
  router.push("/my-ads");
}

function goBackFromDetails() {
  if (!selectedAdId.value) return;
  if (window.history.length > 1) router.back();
  else router.push("/");
}

function toggleAuthMode() {
  authMode.value = authMode.value === "login" ? "register" : "login";
}

function getConditionLabel(condition) {
  return conditionLabels[condition] || condition;
}

watch(
  [token, queryString],
  async ([nextToken]) => {
    if (!nextToken) return;
    await loadAds();
  },
  { immediate: true },
);

watch(
  token,
  (nextToken) => {
    if (!nextToken) return;
    connectSocket();
  },
  { immediate: true },
);

onMounted(() => {
  if (token.value) connectSocket();
});

onBeforeUnmount(() => {
  if (socket) socket.disconnect();
});
</script>

<template>
  <main class="container" v-if="!token">
    <section class="auth">
      <div class="auth__hero">
        <div class="auth__brand">
          <span class="auth__logo" aria-hidden="true">◎</span>
          <div class="auth__brand-text">
            <h1 class="auth__title">Агрегатор объявлений</h1>
            <p class="auth__subtitle">
              Быстрый способ публиковать и находить предложения.
            </p>
          </div>
        </div>
        <ul class="auth__bullets">
          <li>Создавайте объявления с фото</li>
          <li>Фильтруйте по цене, городу и категории</li>
          <li>Управляйте активностью и правками</li>
        </ul>
      </div>

      <form class="card auth__card" @submit="handleAuthSubmit">
        <div class="auth__tabs" role="tablist" aria-label="Авторизация">
          <button
            type="button"
            class="auth__tab"
            :class="{ 'auth__tab--active': authMode === 'login' }"
            role="tab"
            :aria-selected="authMode === 'login'"
            @click="authMode = 'login'"
          >
            Вход
          </button>
          <button
            type="button"
            class="auth__tab"
            :class="{ 'auth__tab--active': authMode === 'register' }"
            role="tab"
            :aria-selected="authMode === 'register'"
            @click="authMode = 'register'"
          >
            Регистрация
          </button>
        </div>

        <h2 class="auth__heading">
          {{ authMode === "login" ? "С возвращением" : "Создать аккаунт" }}
        </h2>
        <p class="auth__hint">
          {{
            authMode === "login"
              ? "Войдите, чтобы продолжить работу с объявлениями."
              : "Регистрация займёт меньше минуты."
          }}
        </p>

        <div v-if="authMode === 'register'" class="field">
          <label class="field__label" for="auth-name">Имя</label>
          <input
            id="auth-name"
            v-model="authForm.name"
            autocomplete="name"
            placeholder="Например, Алексей"
            required
          />
        </div>

        <div class="field">
          <label class="field__label" for="auth-email">Электронная почта</label>
          <input
            id="auth-email"
            v-model="authForm.email"
            type="email"
            autocomplete="email"
            placeholder="name@example.com"
            required
          />
        </div>

        <div class="field">
          <label class="field__label" for="auth-password">Пароль</label>
          <input
            id="auth-password"
            v-model="authForm.password"
            type="password"
            autocomplete="current-password"
            placeholder="Минимум 6 символов"
            required
          />
        </div>

        <button type="submit" class="auth__submit">
          {{ authMode === "login" ? "Войти" : "Создать аккаунт" }}
        </button>

        <p v-if="error" class="error auth__error">{{ error }}</p>
      </form>
    </section>
  </main>

  <main class="container" v-else>
    <header class="app-header">
      <div class="app-header__inner">
        <div class="app-header__left">
          <button
            v-if="selectedAdId"
            type="button"
            class="app-header__back"
            @click="goBackFromDetails"
            aria-label="Назад"
            title="Назад"
          >
            ←
          </button>
          <RouterLink
            class="app-header__brand"
            to="/"
            @click.prevent="goToAdsList"
          >
            <span class="app-header__logo" aria-hidden="true">◎</span>
            <span class="app-header__brand-text">
              <span class="app-header__title">{{ headerTitle }}</span>
              <span class="app-header__subtitle">{{ headerSubtitle }}</span>
            </span>
          </RouterLink>
        </div>

        <nav class="app-header__nav" aria-label="Навигация">
          <RouterLink
            class="app-header__nav-link"
            to="/"
            :aria-current="!isMyAdsPage && !selectedAdId ? 'page' : undefined"
          >
            Все объявления
          </RouterLink>
          <RouterLink
            class="app-header__nav-link"
            to="/my-ads"
            :aria-current="isMyAdsPage ? 'page' : undefined"
          >
            Мои
          </RouterLink>
        </nav>

        <div class="app-header__right">
          <span class="app-header__user" :title="user?.email || user?.name">
            {{ user?.name }}
          </span>
          <button type="button" class="app-header__logout" @click="logout">
            Выйти
          </button>
        </div>
      </div>
    </header>

    <template v-if="selectedAdId && selectedAd">
      <section class="ad-details card">
        <img
          v-if="selectedAd.imageUrl"
          :src="selectedAd.imageUrl"
          alt="Фото объявления"
          class="ad-image-full"
        />
        <h2>{{ selectedAd.title }}</h2>
        <p>{{ selectedAd.description }}</p>
        <p>Категория: {{ selectedAd.category }}</p>
        <p>Город: {{ selectedAd.city }}</p>
        <p>Цена: {{ Number(selectedAd.price).toLocaleString("ru-RU") }} ₽</p>
        <p>Состояние: {{ getConditionLabel(selectedAd.condition) }}</p>
        <p>Статус: {{ selectedAd.isActive ? "Активно" : "Скрыто" }}</p>
        <p>
          Контакт: {{ selectedAd.contactName }} ({{ selectedAd.contactPhone }})
        </p>
        <div class="ad-actions">
          <button @click="goToAdsList">Назад к объявлениям</button>
          <button @click="goToMyAds">К списку моих объявлений</button>
        </div>
      </section>
    </template>

    <template v-else-if="selectedAdId">
      <section class="card">
        <h2>Объявление не найдено</h2>
        <p>Возможно, оно было удалено или ссылка устарела.</p>
        <button @click="goToAdsList">Вернуться к списку</button>
      </section>
    </template>

    <template v-else-if="isMyAdsPage">
      <section class="ads">
        <article v-for="ad in ads" :key="ad._id" class="ad">
          <img
            v-if="ad.imageUrl"
            :src="ad.imageUrl"
            alt="Фото объявления"
            class="ad-image"
          />
          <h3>{{ ad.title }}</h3>
          <p>{{ ad.description }}</p>
          <p>Категория: {{ ad.category }}</p>
          <p>Город: {{ ad.city }}</p>
          <p>Цена: {{ Number(ad.price).toLocaleString("ru-RU") }} ₽</p>
          <p>Состояние: {{ getConditionLabel(ad.condition) }}</p>
          <p>Статус: {{ ad.isActive ? "Активно" : "Скрыто" }}</p>
          <p>Контакт: {{ ad.contactName }} ({{ ad.contactPhone }})</p>
          <div class="ad-actions">
            <RouterLink class="details-link" :to="`/ads/${ad._id}`"
              >Подробнее</RouterLink
            >
            <button @click="startEdit(ad)">Редактировать</button>
            <button class="danger" @click="removeAd(ad._id)">Удалить</button>
          </div>
        </article>
        <p v-if="!ads.length">У вас пока нет объявлений.</p>
      </section>
    </template>

    <template v-else>
      <section class="grid">
        <form class="card" @submit="submitAd">
          <h2>
            {{ editingId ? "Редактирование объявления" : "Новое объявление" }}
          </h2>
          <input
            v-model="adForm.title"
            required
            placeholder="Заголовок объявления"
          />
          <textarea v-model="adForm.description" placeholder="Описание" />
          <input
            v-model="adForm.category"
            required
            placeholder="Категория (например: Электроника)"
          />
          <input v-model="adForm.city" required placeholder="Город" />
          <input
            v-model="adForm.price"
            type="number"
            min="0"
            required
            placeholder="Цена"
          />
          <select v-model="adForm.condition">
            <option value="new">Новое</option>
            <option value="used">Б/у</option>
          </select>
          <input
            v-model="adForm.contactName"
            required
            placeholder="Контактное лицо"
          />
          <input v-model="adForm.contactPhone" required placeholder="Телефон" />
          <input type="file" accept="image/*" @change="handleImageChange" />
          <img
            v-if="adForm.imageUrl"
            :src="adForm.imageUrl"
            alt="Предпросмотр фото"
            class="ad-image-preview"
          />
          <select v-model="adForm.isActive">
            <option :value="true">Активно</option>
            <option :value="false">Скрыто</option>
          </select>
          <button type="submit">
            {{ editingId ? "Сохранить" : "Опубликовать" }}
          </button>
        </form>

        <div class="card">
          <h2>Фильтры</h2>
          <input v-model="filters.search" placeholder="Поиск..." />
          <input v-model="filters.category" placeholder="Категория" />
          <input v-model="filters.city" placeholder="Город" />
          <select v-model="filters.condition">
            <option value="">Состояние: любое</option>
            <option value="new">Новое</option>
            <option value="used">Б/у</option>
          </select>
          <select v-model="filters.isActive">
            <option value="">Статус: любой</option>
            <option value="true">Активные</option>
            <option value="false">Скрытые</option>
          </select>
          <input
            v-model="filters.minPrice"
            type="number"
            min="0"
            placeholder="Цена от"
          />
          <input
            v-model="filters.maxPrice"
            type="number"
            min="0"
            placeholder="Цена до"
          />
          <select v-model="filters.sortBy">
            <option value="createdAt">Дата создания</option>
            <option value="updatedAt">Дата обновления</option>
            <option value="price">Цена</option>
            <option value="title">Заголовок</option>
            <option value="city">Город</option>
            <option value="category">Категория</option>
          </select>
          <select v-model="filters.order">
            <option value="desc">По убыванию</option>
            <option value="asc">По возрастанию</option>
          </select>
        </div>
      </section>

      <section class="ads">
        <article v-for="ad in ads" :key="ad._id" class="ad">
          <img
            v-if="ad.imageUrl"
            :src="ad.imageUrl"
            alt="Фото объявления"
            class="ad-image"
          />
          <h3>{{ ad.title }}</h3>
          <p>{{ ad.description }}</p>
          <p>Категория: {{ ad.category }}</p>
          <p>Город: {{ ad.city }}</p>
          <p>Цена: {{ Number(ad.price).toLocaleString("ru-RU") }} ₽</p>
          <p>Состояние: {{ getConditionLabel(ad.condition) }}</p>
          <p>Статус: {{ ad.isActive ? "Активно" : "Скрыто" }}</p>
          <p>Контакт: {{ ad.contactName }} ({{ ad.contactPhone }})</p>
          <div class="ad-actions">
            <RouterLink class="details-link" :to="`/ads/${ad._id}`"
              >Подробнее</RouterLink
            >
            <button @click="startEdit(ad)">Редактировать</button>
            <button class="danger" @click="removeAd(ad._id)">Удалить</button>
          </div>
        </article>
        <p v-if="!ads.length">
          Объявлений пока нет. Создайте первое объявление.
        </p>
      </section>
    </template>

    <p v-if="error" class="error">{{ error }}</p>
  </main>
</template>
