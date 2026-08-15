package com.qingjiai.accessibility

internal data class CapturedPaymentPage(
  val providerLabel: String,
  val text: String,
)

internal object PaymentPageClassifier {
  private val providerLabels = mapOf(
    "com.tencent.mm" to "微信支付页面",
    "com.eg.android.AlipayGphone" to "支付宝支付页面",
  )
  private val successCues = listOf(
    "支付成功",
    "付款成功",
    "成功付款",
    "交易成功",
    "收款成功",
    "收款到账",
    "退款成功",
    "退款到账",
    "转账成功",
  )
  private val unsafeCues = listOf(
    "支付失败",
    "付款失败",
    "交易失败",
    "交易关闭",
    "订单已取消",
    "等待付款",
    "待支付",
    "确认支付",
    "确认付款",
    "立即支付",
    "输入支付密码",
  )
  private val resultPageCues = listOf(
    "完成",
    "返回商家",
    "查看订单",
    "查看账单",
    "交易详情",
    "支付详情",
    "付款方式",
    "收款方",
    "订单信息",
  )
  private val amountPattern = Regex(
    """(?:[¥￥]\s*(?:\d{1,3}(?:,\d{3})+|\d{1,9})(?:\.\d{1,2})?|(?:\d{1,3}(?:,\d{3})+|\d{1,9})(?:\.\d{1,2})?\s*元|(?:实付|付款金额|支付金额|消费金额|收款金额|退款金额|到账金额)\s*[:：]?\s*(?:人民币\s*)?(?:\d{1,3}(?:,\d{3})+|\d{1,9})(?:\.\d{1,2})?)""",
  )

  fun classify(
    packageName: String,
    visibleTexts: List<String>,
  ): CapturedPaymentPage? {
    val providerLabel = providerLabels[packageName] ?: return null
    val normalized = visibleTexts
      .asSequence()
      .map { it.replace(Regex("\\s+"), " ").trim() }
      .filter(String::isNotEmpty)
      .distinct()
      .take(MAX_TEXT_NODES)
      .toList()
    if (normalized.isEmpty()) return null

    val combined = normalized.joinToString("\n").take(MAX_RESULT_CHARACTERS)
    val hasResultHeading = successCues.any { cue ->
      normalized.any { line ->
        line == cue || (line.length <= MAX_RESULT_HEADING_CHARACTERS && line.startsWith(cue))
      }
    }
    if (!hasResultHeading) return null
    if (resultPageCues.none { cue -> normalized.any { it.contains(cue) } }) return null
    if (unsafeCues.any(combined::contains)) return null
    if (!amountPattern.containsMatchIn(combined)) return null

    return CapturedPaymentPage(
      providerLabel = providerLabel,
      text = "$providerLabel\n$combined".take(MAX_RESULT_CHARACTERS),
    )
  }

  private const val MAX_TEXT_NODES = 250
  private const val MAX_RESULT_CHARACTERS = 2_000
  private const val MAX_RESULT_HEADING_CHARACTERS = 24
}
