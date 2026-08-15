package com.qingjiai.accessibility

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PaymentPageClassifierTest {
  @Test
  fun acceptsWechatAndAlipayCompletedPaymentPages() {
    val wechat = PaymentPageClassifier.classify(
      "com.tencent.mm",
      listOf("支付成功", "￥12.80", "便利店", "完成"),
    )
    val alipay = PaymentPageClassifier.classify(
      "com.eg.android.AlipayGphone",
      listOf("收款成功", "到账金额：18.50", "交易详情"),
    )

    assertEquals("微信支付页面", wechat?.providerLabel)
    assertTrue(wechat?.text?.contains("￥12.80") == true)
    assertEquals("支付宝支付页面", alipay?.providerLabel)
  }

  @Test
  fun rejectsOtherAppsAndPagesWithoutACompletedAmount() {
    assertNull(
      PaymentPageClassifier.classify(
        "com.example.fake",
        listOf("支付成功", "￥100.00"),
      ),
    )
    assertNull(
      PaymentPageClassifier.classify(
        "com.tencent.mm",
        listOf("张三", "支付成功", "100 元"),
      ),
    )
    assertNull(
      PaymentPageClassifier.classify(
        "com.eg.android.AlipayGphone",
        listOf("确认支付", "￥100.00"),
      ),
    )
  }

  @Test
  fun rejectsFailureOrConfirmationTextEvenWhenSuccessTextIsAlsoPresent() {
    assertNull(
      PaymentPageClassifier.classify(
        "com.tencent.mm",
        listOf("上一笔支付成功", "本次支付失败", "￥10.00", "交易详情"),
      ),
    )
    assertNull(
      PaymentPageClassifier.classify(
        "com.tencent.mm",
        listOf("确认付款", "支付成功可获积分", "￥10.00", "完成"),
      ),
    )
  }
}
