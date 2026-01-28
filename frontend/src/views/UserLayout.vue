<template>
  <div>
    <transition name="slide-fade">
      <nav class="navbar navbar-expand-lg navbar-light bg-light mb-3 justify-content-center" v-if="navbarVisible">
        <router-link class="navbar-brand " to="/">{{ $t('message.home') }}</router-link>

        <button @click="toggleNavbar" class="toggle-button btn btn-primary">
          {{ navbarVisible ? '隐藏导航栏' : '显示导航栏' }}
        </button>
        <button class="navbar-toggler" type="button" @click="isNavOpen = !isNavOpen">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse justify-content-center" :class="{ show: isNavOpen }" id="navbarNav">
          <select v-model="selectedLanguage" class="custom-select ml-3 mr-3">
            <option v-for="lang in languages" :key="lang.code" :value="lang.code">{{ lang.name }}</option>
          </select>
        </div>
        <router-link to="/Introduce" class="text-info">{{ $t('message.introduce') }}</router-link>
      </nav>
      <button v-else @click="toggleNavbar" class="btn btn-outline-info btn-sm" style="opacity: 0.5;">
        {{ navbarVisible ? '隐藏导航栏' : '显示导航栏' }}
      </button>
    </transition>
    <div class="mt-3">
      <!-- 这里是插槽 -->
      <slot></slot>
      <div v-if="$slots.default === undefined">No content in slot</div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'UserLayout',
  data() {
    return {
      isNavOpen: false,
      selectedLanguage: 'cn',
      languages: [
        { code: 'cn', name: 'Chinese' },
        { code: 'en', name: 'English' },
      ],
      navbarVisible: false,
    };
  },
  watch: {
    selectedLanguage(newLang) {
      this.$i18n.locale = newLang;
    },
  },
  methods: {
    toggleNavbar() {
      this.navbarVisible = !this.navbarVisible;
    },
  },
};
</script>

<style>
/* 下滑效果 */
.slide-down-enter-active,
.slide-down-leave-active {
  transition: all 0.3s ease;
}

.slide-down-enter,
.slide-down-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}

/* 上滑效果 */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s ease;
}

.slide-up-enter,
.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}
</style>
