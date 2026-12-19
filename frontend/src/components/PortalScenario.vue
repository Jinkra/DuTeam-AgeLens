<script setup>
import { computed, ref, watch } from 'vue'
import { CalendarDays, Wallet, FileSearch, Check, CircleCheck, ArrowLeft } from 'lucide-vue-next'

const props = defineProps({ scenario: Number, fixed: Boolean })
const examples = [
  {
    icon: CalendarDays, title: '门诊预约', action: '确认预约', oldAction: '确认',
    columns: ['就诊科室', '门诊类型', '就诊日期', '时段'],
    values: ['老年医学科', '普通门诊', '周三', '09:00–09:30'],
    tips: ['日期单独显示', '时段与科室分组'], issues: ['横向表格密集', '确认信息分散'],
    result: '预约信息已核对', detail: '老年医学科 · 普通门诊，周三上午 09:00–09:30。'
  },
  {
    icon: Wallet, title: '生活缴费', action: '确认缴费', oldAction: '确定',
    columns: ['户号尾号', '水费', '污水处理费', '合计'],
    values: ['3026', '56.00', '12.50', '68.50'],
    tips: ['总额前置', '费用逐项列出'], issues: ['金额挤在同一行', '缺少金额单位'],
    result: '账单信息已核对', detail: '户号尾号 3026，本月应缴 68.50 元。'
  },
  {
    icon: FileSearch, title: '社保查询', action: '查看明细', oldAction: '下一步',
    columns: ['险种', '业务类型', '状态码', '日期'],
    values: ['养老保险', '待遇发放', '03', '12/15'],
    tips: ['到账结果前置', '办理进度可追踪'], issues: ['状态码难理解', '下一步用途不明'],
    result: '养老金到账明细', detail: '12 月 15 日，养老金 2,860.00 元已转入尾号 6812 的银行卡。'
  }
]
const item = computed(() => examples[props.scenario])
const done = ref(false)
watch(() => [props.scenario, props.fixed], () => { done.value = false })
</script>

<template>
  <div class="model">
    <div class="sample" aria-live="polite">
      <div class="sample-heading">
        <component :is="item.icon" :size="21"/>{{item.title}}<small>模拟页面</small>
      </div>
      <div class="sample-content" :key="scenario + '-' + fixed + '-' + done">
        <div v-if="done" class="receipt">
          <CircleCheck :size="32"/><strong>{{item.result}}</strong>
          <p>{{item.detail}}</p>
        </div>
        <div v-else-if="!fixed" class="legacy">
          <div>{{item.title}} / 业务办理 / 信息确认</div>
          <table>
            <thead><tr><th v-for="column in item.columns" :key="column">{{column}}</th></tr></thead>
            <tbody><tr><td v-for="value in item.values" :key="value">{{value}}</td></tr></tbody>
          </table>
          <small>请核对以上信息后继续操作。</small>
        </div>
        <div v-else-if="scenario===0" class="visit">
          <div class="date-stub"><strong>周三</strong>上午</div>
          <div><strong>09:00 – 09:30</strong><p>老年医学科</p>普通门诊</div>
        </div>
        <div v-else-if="scenario===1" class="bill">
          <div>本月应缴 <strong>68.50 元</strong></div>
          <div>用水户号 <b>尾号 3026</b></div>
          <div>水费 <b>56.00 元</b></div>
          <div>污水处理费 <b>12.50 元</b></div>
        </div>
        <div v-else class="pension">
          <strong><CircleCheck/>本月养老金已到账</strong>
          <ol><li>社保审核通过</li><li>银行已发放</li><li>12 月 15 日到账</li></ol>
        </div>
      </div>
      <div class="sample-footer">
        <small>仅供体验，不提交业务</small>
        <button v-if="done" @click="done=false"><ArrowLeft :size="16"/>返回</button>
        <button v-else :class="{compact:!fixed}" @click="done=true">{{fixed?item.action:item.oldAction}}</button>
      </div>
    </div>
    <div class="measure"><span v-for="tip in (fixed?item.tips:item.issues)" :key="tip"><Check v-if="fixed"/>{{tip}}</span></div>
  </div>
</template>

<style scoped>
.sample {max-width:450px;margin:auto;background:white;border-radius:18px;padding:22px 24px;box-shadow:0 18px 34px #183b6817}
.sample-heading,.sample-footer,.bill>div,.pension strong {display:flex;align-items:center;gap:9px}
.sample-heading {font-weight:650;color:var(--sea);padding-bottom:14px;border-bottom:1px solid #dce6f1}
.sample small {font-size:13px;color:#526984;font-weight:400}
.sample-heading small {margin-left:auto}
.sample-content {min-height:205px;display:grid;align-items:center;animation:lens-rise .35s ease;padding:18px 0}
.legacy {font-size:13px;color:#64758a}
.legacy table {border-collapse:collapse;width:100%;margin:14px 0;font-size:13px}
.legacy :is(th,td) {background:white;color:#64758a;text-align:center;padding:8px 3px;border:1px solid #dce3ec;font-weight:400}
.legacy th {background:#f2f5f8}
.visit {display:flex;align-items:stretch;gap:7%;color:#475f78}
.date-stub {display:grid;align-content:center;justify-items:center;gap:6px;width:29%;background:#e9f3ff;color:var(--sea);border-radius:12px;border-right:2px dashed #aacbf0}
.visit strong,.bill strong,.pension strong,.receipt strong {font-size:clamp(19px,1.8vw,25px);color:var(--navy)}
.date-stub strong {color:var(--sea)}
.visit p {font-size:20px;font-weight:650;color:var(--navy);margin:4px 0}
.bill {display:grid;gap:6px;font-variant-numeric:tabular-nums}
.bill>div {justify-content:space-between}
.bill>div:first-child {border-bottom:1px dashed #bdcfe4;padding-bottom:10px;margin-bottom:4px}
.bill strong {font-size:26px;color:var(--sea)}
.pension strong,.receipt svg {color:#096658}
.pension ol {list-style:none;margin:12px 0 0 11px;padding:0 0 0 18px;border-left:2px solid #acd6cd}
.pension li {position:relative;line-height:1.95}
.pension li:before {content:'';position:absolute;left:-24px;top:calc(50% - 5px);width:10px;height:10px;background:#14846e;box-shadow:0 0 0 3px white;border-radius:50%}
.receipt {display:grid;gap:6px}
.sample-footer {justify-content:space-between;border-top:1px solid #dce6f1;padding-top:15px}
.sample-footer button {flex:none;border-radius:9px;background:var(--sea);color:white;padding:0 18px;min-height:44px}
.sample-footer button.compact {min-height:32px;padding:0 13px;font-size:13px;border-radius:4px;background:#356491}
.sample-footer button:hover {background:#073968;color:white}
@media(max-width:520px){
  .sample {padding:17px 14px}
  .sample-footer small {max-width:8em}
  .sample-footer button {padding:0 12px}
  .legacy table {table-layout:fixed;overflow-wrap:anywhere}
  .visit {gap:5%}
  .visit strong {font-size:18px}
}
</style>
