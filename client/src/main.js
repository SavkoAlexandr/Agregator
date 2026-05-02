import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";
import "./styles.css";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: App },
    { path: "/my-ads", component: App },
    { path: "/ads/:id", component: App }
  ]
});

createApp(App).use(router).mount("#root");
