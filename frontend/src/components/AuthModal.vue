<script setup>
import { reactive, ref, watch } from 'vue'
import { ArrowRight, Eye, EyeOff, LoaderCircle, X } from 'lucide-vue-next'
import { api } from '../api'
import { captchaRequestHeaders, refreshAliyunCaptcha, verifyWithAliyunCaptcha } from '../aliyunCaptcha'
const props = defineProps({ initialMode: { type: String, default: 'login' } })
const emit = defineEmits(['close', 'authenticated'])
const mode = ref(props.initialMode)
const form = reactive({ name: '', email: '', password: '' })
const loading = ref(false); const error = ref(''); const showPassword = ref(false)
function switchMode(next) { mode.value = next; error.value = '' }
watch(() => props.initialMode, (value) => { mode.value = value })
async function submit() {
  loading.value = true; error.value = ''
  try {
    const captchaVerifyParam = await verifyWithAliyunCaptcha()
    const data = await api(mode.value === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', headers: captchaRequestHeaders(captchaVerifyParam), body: JSON.stringify(form) })
    emit('authenticated', data)
  } catch (e) { error.value = e.message } finally { refreshAliyunCaptcha(); loading.value = false }
}
</script>
<template>
  <div class="modal-backdrop auth-backdrop" @click.self="$emit('close')">
    <div class="auth-split" role="dialog" aria-modal="true" aria-label="适老镜账户" @keydown.esc="$emit('close')">

      <form class="auth-dialog" @submit.prevent="submit">
        <button type="button" class="icon-button close-button" title="关闭" @click="$emit('close')"><X :size="20" /></button>
        <div class="auth-brand"><img width="40" src="/brand/lens.svg" alt="">AgeLens 适老镜</div>
        <div class="auth-tabs" role="tablist"><button type="button" :class="{ active: mode === 'login' }" @click="switchMode('login')">登录</button><button type="button" :class="{ active: mode === 'register' }" @click="switchMode('register')">注册</button><i :class="mode"></i></div>
        <div class="auth-heading"><h2>{{ mode === 'login' ? '欢迎回来' : '创建你的项目空间' }}</h2><p>{{ mode === 'login' ? '继续管理网站适老化评测与整改。' : '免费创建账号，无需绑定支付方式。' }}</p></div>
        <label v-if="mode === 'register'">姓名<input v-model="form.name" required placeholder="你的姓名" autocomplete="name" /></label>
        <label v-if="mode === 'login'">用户名或邮箱<input v-model.trim="form.email" type="text" autofocus required autocomplete="username" placeholder="请输入用户名或邮箱" /></label>
        <label v-else>邮箱<input v-model.trim="form.email" type="email" required autocomplete="email" placeholder="name@example.com" /></label>
        <label>密码<span class="auth-password"><input v-model="form.password" :type="showPassword ? 'text' : 'password'" required minlength="6" placeholder="至少6位" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" /><button type="button" :title="showPassword ? '隐藏密码' : '显示密码'" @click="showPassword = !showPassword"><EyeOff v-if="showPassword" :size="16" /><Eye v-else :size="16" /></button></span></label>
        <p v-if="error" class="error-message">{{ error }}</p>
        <button class="button button-primary button-wide auth-submit" :disabled="loading"><LoaderCircle v-if="loading" class="spin" :size="17" />{{ loading ? '处理中...' : mode === 'login' ? '登录' : '免费注册' }}<ArrowRight v-if="!loading" :size="17" /></button>
        <p class="auth-terms">{{ mode === 'login' ? '登录即表示同意服务条款与隐私政策' : '注册即表示同意服务条款与隐私政策' }}</p>
      </form>
    </div>
  </div>
</template>

<style scoped>
.auth-backdrop { backdrop-filter: blur(6px); background: rgba(12, 15, 29, 0.5) !important; }
.auth-split { display: grid; width:min(440px,100%);max-height:94dvh;overflow:auto; border-radius: 24px; background: #fff; box-shadow: 0 40px 100px -30px rgba(12, 15, 29, 0.6); animation: auth-in 0.3s var(--ease); }
@keyframes auth-in { from { opacity: 0; transform: translateY(12px) scale(0.98); } }
.auth-dialog { position: relative; display: grid; gap: 14px; align-content: start; width: auto !important; max-width: none !important; margin: 0 !important; padding: 30px !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; }
.auth-tabs { position: relative; display: grid; grid-template-columns: 1fr 1fr; width:100%; padding: 4px; border-radius: 12px; background: var(--canvas); }
.auth-tabs button { position: relative; z-index: 1; padding: 7px 0; border: 0; color: var(--muted); font-weight: 650; background: none; cursor: pointer; transition: color 0.2s; }
.auth-tabs button.active { color: var(--ink); }
.auth-tabs i { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc(50% - 4px); border-radius: 9px; background: #fff; box-shadow: var(--shadow-sm); transition: transform 0.28s var(--ease); }
.auth-tabs i.register { transform: translateX(100%); }
.auth-heading h2 { margin: 6px 0 4px; font-size: 24px; letter-spacing: -0.02em; }
.auth-heading p { margin: 0; color: var(--muted); font-size: 13.5px; }
.auth-dialog label { display: grid; gap: 6px; color: var(--ink-2); font-size: 13px; font-weight: 600; }
.auth-dialog input { height: 44px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 11px; font-size: 14px; background: #fff; }
.auth-password { position: relative; display: block; }
.auth-password input { width: 100%; padding-right: 44px; }
.auth-password button { position: absolute; top: 50%; right: 8px; display: grid; width: 30px; height: 30px; place-items: center; border: 0; border-radius: 8px; color: var(--subtle); background: none; transform: translateY(-50%); cursor: pointer; }
.auth-password button:hover { color: var(--ink); background: var(--canvas); }
.auth-submit { justify-content: center; height: 46px; margin-top: 4px; }
.auth-terms { margin: 0; color: var(--subtle); font-size: 12px; text-align: center; }
.close-button { position: absolute; top: 16px; right: 16px; }
.auth-backdrop {z-index:300;padding:12px}.auth-brand {font-size:19px;color:#102c50}.auth-dialog {min-width:0}.auth-dialog label {font-size:15px}.auth-tabs button {padding:11px}.auth-dialog .auth-heading {animation:auth-in .35s ease-out}
</style>
