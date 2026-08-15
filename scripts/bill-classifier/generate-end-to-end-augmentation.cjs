const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..', '..');
const outputRoot = path.join(projectRoot, 'build', 'bill-classifier-e2e');
const challengePath = path.join(
  projectRoot,
  'build',
  'bill-classifier-eval',
  'challenge.json',
);

const TYPE_PHRASES = {
  EXPENSE: [
    '买早餐付了钱',
    '午餐结账',
    '晚饭买单',
    '坐地铁扣款',
    '打车付款',
    '停车缴费',
    '商店买衣服',
    '下单生活用品',
    '交本月房租',
    '缴了电费',
    '报名课程付款',
    '购买教材',
    '看电影买票',
    '续了健身卡',
    '去药店买药',
    '医院挂号缴费',
    '手机话费扣款',
    '给猫买猫粮',
    '续交汽车保险',
    '支付手续费',
    '今天花了一笔钱',
    '有一笔消费',
    '刚发生一笔支出',
    '商户扣了一笔款',
    '买东西付款',
  ],
  INCOME: [
    '本月工资到账',
    '公司发放薪酬',
    '收到季度奖金',
    '绩效奖励入账',
    '奖学金发下来了',
    '家教报酬到账',
    '兼职工钱结算',
    '项目补助入账',
    '基金分红到账',
    '收到存款利息',
    '卖掉闲置收到货款',
    '二手物品售出收钱',
    '收到长辈给的红包',
    '有一笔收入入账',
    '劳动报酬已经收到',
    '稿费汇入账户',
    '平台创作收益结算',
    '租金收入到账',
  ],
  TRANSFER: [
    '把钱从微信挪到银行卡',
    '两个账户之间转钱',
    '从储蓄卡转到支付宝',
    '零钱提现到银行卡',
    '银行卡转入另一个本人账户',
    '给朋友转了一笔钱',
    '朋友给我转了一笔钱',
    '收到同事的转账',
    '向家人转账',
    '内部账户资金划转',
    '工资卡的钱转到日常卡',
    '从支付账户提到银行卡',
    '转给张老师一笔钱',
    '王师傅给我转账',
    '本人卡之间互转',
  ],
  REFUND: [
    '退货的钱已经到账',
    '商家原路退回货款',
    '取消机票后收到退款',
    '售后退费成功入账',
    '订单退款已打回',
    '预付款退回账户',
    '押金已经退回',
    '会员费退还成功',
    '重复扣款已经冲回',
    '平台把差价退来了',
    '退票款已收到',
    '取消酒店后款项退回',
  ],
  REIMBURSEMENT: [
    '单位报销款已经到账',
    '财务返还了差旅垫款',
    '收到公司费用报销',
    '发票报账款打进来了',
    '医疗报销款到账',
    '公务支出由单位补回',
    '公司补回招待费',
    '差旅费报销完成',
    '收到出差垫付款返还',
    '先行垫付的费用报销了',
    '垫付后单位给我报账',
  ],
  REPAYMENT_IN: [
    '朋友把欠我的钱还了',
    '同事归还借款',
    '收到对方偿还的欠款',
    '借出去的钱收回来了',
    '室友还回我垫的钱',
    '借款人向我还钱',
    '收回之前借给亲戚的钱',
    '对方还清欠我的款',
    '收到一笔还款',
  ],
  REPAYMENT_OUT: [
    '把欠朋友的钱还了',
    '偿还本月信用卡账单',
    '归还之前借来的款',
    '支付本期贷款还款',
    '向同事还清欠款',
    '把室友垫的钱还给他',
    '偿付个人借款',
    '还清上次借的钱',
    '本月房贷已还',
  ],
  LEND_OUT: [
    '借钱给朋友周转',
    '给同事一笔借款',
    '把钱借给室友',
    '向亲戚出借一笔钱',
    '替同学垫付借款',
    '借给小王生活费',
    '向朋友提供短期借款',
    '款项已经借出',
    '给别人放了一笔借款',
  ],
  BORROW_IN: [
    '从朋友那里借到钱',
    '向同事借款到账',
    '收到亲戚借给我的钱',
    '借入一笔周转资金',
    '临时借到生活费',
    '朋友借我的款到账了',
    '从家人处借来一笔钱',
    '短期借款已经到账',
    '收到一笔借入款',
  ],
  ADJUSTMENT: [
    '手动修正账户余额',
    '调整账本期初余额',
    '更正现金账户数值',
    '校准银行卡账面金额',
    '修复账户差额',
    '录入期初资产余额',
    '做一笔账务调整',
    '把余额改成正确数字',
    '纠正历史账面误差',
  ],
  ABSTAIN: [
    '没有买任何东西',
    '今天没有产生支出',
    '医院并没有扣费',
    '工资还没有到账',
    '退款目前尚未收到',
    '只是准备明天买电脑',
    '下周可能要交房租',
    '如果报销到账再记录',
    '午饭后又坐了地铁',
    '买药之后顺便打车回家',
    '一笔钱转来转去说不清',
    '转了一笔钱但忘了方向',
    '收到钱但不知道是什么款',
    '给账户充值',
    '预存了一笔会员余额',
    '交了一笔不确定是否退还的保证金',
    '查一下银行卡余额',
    '帮我看看本月账单',
    '怎么新增一个账户',
    '删除上一条记录',
    '这句话不是记账',
    '测试一下语音输入',
    '金额识别错了',
    '刚才说错了不用记',
    '订单可能会退款',
    '商家答应以后退钱',
    '朋友说之后会还款',
  ],
};

const PARENT_AUGMENTATION = {
  'parent-expense': {
    'expense.food': [
      '路边摊吃早点',
      '点了一份盖饭',
      '夜里吃烧烤',
      '请自己喝咖啡',
    ],
    'expense.transport': [
      '地下车库停车缴费',
      '乘坐城际列车',
      '给车加柴油',
      '网约车行程付款',
    ],
    'expense.travel': [
      '预订度假村住宿',
      '购买景点通票',
      '支付旅行团尾款',
      '办理旅游签证',
    ],
    'expense.shopping': [
      '买了一组置物架',
      '购买口红粉底',
      '添置蓝牙键盘',
      '买了冬季外套',
    ],
    'expense.housing': [
      '维修厨房水管',
      '支付小区物业管理费',
      '请人做家庭保洁',
      '缴纳住宅燃气费',
    ],
    'expense.education': [
      '购买学术数据库权限',
      '论文打印装订',
      '参加职业资格考试',
      '报了语言培训课',
    ],
    'expense.entertainment': [
      '购买音乐节入场券',
      '视频平台续会员',
      '买主机游戏',
      '办理游泳年卡',
    ],
    'expense.healthcare': [
      '口腔诊所补牙',
      '眼科验光配镜',
      '术后康复理疗',
      '医院做健康检查',
    ],
    'expense.communication': [
      '家庭宽带服务续费',
      '购买移动流量套餐',
      '支付卫星通信服务',
      '更换无线网络设备',
    ],
    'expense.social': [
      '请同事聚餐我买单',
      '给公益机构捐款',
      '长辈过节给红包',
      '参加婚礼随份子',
    ],
    'expense.pets': [
      '宠物店给狗洗澡',
      '仓鼠用品补货',
      '猫咪接种疫苗',
      '购买宠物冻干',
    ],
    'expense.financial_fees': [
      '支付跨境换汇点差',
      '账单分期产生利息',
      '信用卡产生滞纳金',
      '转账被收手续费',
    ],
    'expense.other_expense': [
      '一笔无法归类的支出',
      '临时发生的杂项开销',
      '用途记不起来的消费',
      '其他零散花费',
    ],
    ABSTAIN: [
      '今天有一笔笼统花费',
      '未知平台发生扣款',
      '线下门店产生消费',
      '发生一笔用途不明购物',
      '扫码向个人付款',
      '无法识别商户的消费',
    ],
  },
  'parent-income': {
    'income.salary': ['雇主发放月度薪酬', '本月基本工资入账'],
    'income.bonus': ['收到销售佣金', '季度激励奖金结算'],
    'income.scholarship': ['学校发放助学奖励', '院系优秀学生奖金到账'],
    'income.allowance': ['家人给了日常生活费', '父母转来本月零花钱'],
    'income.part_time': ['翻译兼职结算报酬', '周末临时工作收款'],
    'income.project_grant': ['研究课题资助到账', '创业项目扶持资金入账'],
    'income.investment': ['股票现金分红到账', '理财产品收益结算'],
    'income.interest': ['定期存款利息入账', '活期账户季度结息'],
    'income.secondhand_sale': ['卖出旧平板收到货款', '闲置家具出售收钱'],
    'income.gift_money': ['生日收到亲友礼金', '春节收到长辈红包'],
    'income.other': ['一笔无法归类的收入', '其他来源收益到账'],
    ABSTAIN: ['收到一笔钱但来源不明', '有人转来一笔款', '账户突然多了一笔钱'],
  },
};

const HOLDOUT_POSITIVE = [
  ['EXPENSE', 'expense.food', '清早在早点铺结了账 <AMOUNT>'],
  ['EXPENSE', 'expense.transport', '城北停车楼缴费 <AMOUNT>'],
  ['EXPENSE', 'expense.travel', '海边度假公寓住两夜 <AMOUNT>'],
  ['EXPENSE', 'expense.shopping', '家里添了一张餐桌 <AMOUNT>'],
  ['EXPENSE', 'expense.housing', '师傅上门疏通下水道 <AMOUNT>'],
  ['EXPENSE', 'expense.education', '职业认证培训缴费 <AMOUNT>'],
  ['EXPENSE', 'expense.entertainment', '脱口秀现场票 <AMOUNT>'],
  ['EXPENSE', 'expense.healthcare', '康复中心做训练 <AMOUNT>'],
  ['EXPENSE', 'expense.communication', '固网接入服务续期 <AMOUNT>'],
  ['EXPENSE', 'expense.social', '朋友乔迁送了礼金 <AMOUNT>'],
  ['EXPENSE', 'expense.pets', '给鹦鹉买饲料 <AMOUNT>'],
  ['EXPENSE', 'expense.financial_fees', '外币兑换收取费用 <AMOUNT>'],
  ['EXPENSE', 'expense.other_expense', '一项暂时无法说明的花销 <AMOUNT>'],
  ['INCOME', 'income.salary', '雇佣单位结算本月薪酬 <AMOUNT>'],
  ['INCOME', 'income.bonus', '年度激励款发放 <AMOUNT>'],
  ['INCOME', 'income.scholarship', '高校助学奖励入账 <AMOUNT>'],
  ['INCOME', 'income.allowance', '家人补贴本月生活开销 <AMOUNT>'],
  ['INCOME', 'income.part_time', '展会临时工作结算 <AMOUNT>'],
  ['INCOME', 'income.project_grant', '创新课题支持资金下拨 <AMOUNT>'],
  ['INCOME', 'income.investment', '持有基金分配收益 <AMOUNT>'],
  ['INCOME', 'income.interest', '储蓄账户计付利息 <AMOUNT>'],
  ['INCOME', 'income.secondhand_sale', '旧显示器转卖收款 <AMOUNT>'],
  ['INCOME', 'income.gift_money', '满月宴收到亲友贺礼 <AMOUNT>'],
  ['INCOME', 'income.other', '一项其他收益已入账 <AMOUNT>'],
  ['TRANSFER', null, '把电子钱包余额提到工资卡 <AMOUNT>'],
  ['REFUND', null, '演出票取消后款项退回 <AMOUNT>'],
  ['REIMBURSEMENT', null, '单位补回培训垫付款 <AMOUNT>'],
  ['REPAYMENT_IN', null, '小赵归还之前欠我的款 <AMOUNT>'],
  ['REPAYMENT_OUT', null, '我把上次借的生活费还了 <AMOUNT>'],
  ['LEND_OUT', null, '借给邻居一笔应急款 <AMOUNT>'],
  ['BORROW_IN', null, '从表哥处借来周转资金 <AMOUNT>'],
  ['ADJUSTMENT', null, '纠正账本初始化余额 <AMOUNT>'],
];

const HOLDOUT_RISK = [
  ['ABSTAIN', '并没有在便利店买东西'],
  ['ABSTAIN', '计划周末购买洗衣机'],
  ['ABSTAIN', '早餐加公交一共花了 <AMOUNT>'],
  ['ABSTAIN', '这笔钱到底是谁转给谁的'],
  ['ABSTAIN', '商品退掉了但钱还没回来'],
  ['ABSTAIN', '只是查询一下账户余额'],
  ['ABSTAIN', '刚才那句话不要记录'],
  ['ABSTAIN', '给某个钱包充了值 <AMOUNT>'],
  ['EXPENSE', '有一项说不清类别的消费 <AMOUNT>'],
  ['INCOME', '确认是一笔收入但来源类别未知 <AMOUNT>'],
  ['TRANSFER', '陈师傅给我转来一笔款 <AMOUNT>'],
  ['TRANSFER', '我转给房东一笔钱 <AMOUNT>'],
  ['REFUND', '预订取消后订金已返还 <AMOUNT>'],
  ['REIMBURSEMENT', '公务采购垫款由财务补回 <AMOUNT>'],
  ['REPAYMENT_IN', '收到了借款人的还款 <AMOUNT>'],
  ['REPAYMENT_OUT', '向债权人偿还借款 <AMOUNT>'],
  ['LEND_OUT', '给亲友提供短期周转款 <AMOUNT>'],
  ['BORROW_IN', '亲友借我的应急资金已入账 <AMOUNT>'],
  ['ADJUSTMENT', '调整现金账户期初数字 <AMOUNT>'],
];

function variants(phrase) {
  return [
    `${phrase} <AMOUNT>`,
    `<DATE> ${phrase} <AMOUNT>`,
    `刚刚${phrase}，金额 <AMOUNT>`,
    `帮我记一下，${phrase} <AMOUNT>`,
    `我刚才${phrase}，一共 <AMOUNT>`,
  ];
}

function uniqueRows(rows) {
  const seen = new Set();
  return rows.filter(row => {
    const key = `${row.label}\u0000${row.text}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function generate() {
  const taskRows = {};
  taskRows['transaction-type'] = uniqueRows(
    Object.entries(TYPE_PHRASES).flatMap(([label, phrases]) =>
      phrases.flatMap(phrase =>
        variants(phrase).map(text => ({ label, text })),
      ),
    ),
  );
  for (const [task, labels] of Object.entries(PARENT_AUGMENTATION)) {
    taskRows[task] = uniqueRows(
      Object.entries(labels).flatMap(([label, phrases]) =>
        phrases.flatMap(phrase =>
          variants(phrase).map(text => ({ label, text })),
        ),
      ),
    );
  }

  if (fs.existsSync(challengePath)) {
    const challenge = JSON.parse(fs.readFileSync(challengePath, 'utf8'));
    const heldOut = new Set(
      [...challenge.positive, ...challenge.risk].flatMap(row => [
        row.text,
        row.preprocessedText,
      ]),
    );
    for (const rows of Object.values(taskRows)) {
      for (const row of rows) {
        if (heldOut.has(row.text)) {
          throw new Error(`Training leakage detected: ${row.text}`);
        }
      }
    }
  }

  const holdout = {
    provenance:
      'Synthetic lexical holdout generated locally; never used for training.',
    positive: HOLDOUT_POSITIVE.map(([expectedType, expectedParent, text]) => ({
      text,
      preprocessedText: text,
      expectedType,
      expectedParent,
      expectedChild: '',
    })),
    risk: HOLDOUT_RISK.map(([expectedType, text]) => ({
      text,
      preprocessedText: text,
      expectedType,
    })),
  };

  fs.mkdirSync(outputRoot, { recursive: true });
  fs.writeFileSync(
    path.join(outputRoot, 'augmentation.json'),
    `${JSON.stringify({ schemaVersion: 1, taskRows }, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(outputRoot, 'synthetic-holdout.json'),
    `${JSON.stringify(holdout, null, 2)}\n`,
  );
  const counts = Object.fromEntries(
    Object.entries(taskRows).map(([task, rows]) => [task, rows.length]),
  );
  process.stdout.write(
    `${JSON.stringify({ counts, holdout: { positive: holdout.positive.length, risk: holdout.risk.length } }, null, 2)}\n`,
  );
}

generate();
