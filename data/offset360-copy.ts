// Plain data module (no 'use client') so it can be used by BOTH the client
// Offset360Page component and the server route (localized metadata / JSON-LD).
import type { SiteLocale } from '@/components/language-provider';

export type Offset360Copy = {
  metaTitle: string;
  metaDescription: string;
  heroLede: string;
  watchFilm: string;
  talkToExpert: string;
  videoTitle: string;
  problemEyebrow: string;
  problemTitleMain: string;
  problemTitleEm: string;
  problemBody: string;
  ideaEyebrow: string;
  ideaTitle: string;
  ideaLede: string;
  learnMore: string;
  bundle: { role: string; description: string; imageAlt: string }[];
  features: { eyebrow: string; title: string; body: string; chips: string[]; imageAlt: string }[];
  stepsEyebrow: string;
  stepsTitle: string;
  steps: { title: string; body: string }[];
  roiEyebrow: string;
  roiPrefix: string;
  roiSub: string;
  numberLabels: string[];
  deployEyebrow: string;
  deployTitle: string;
  process: { title: string; body: string }[];
  includedEyebrow: string;
  includedTitle: string;
  included: string[];
  reassurePre: string;
  reassureStrong: string;
  reassurePost: string;
  faqEyebrow: string;
  faqTitle: string;
  ctaEyebrow: string;
  ctaTitle: string;
  ctaBody: string;
  ctaPrimary: string;
  ctaSecondary: string;
  breadcrumbHome: string;
  photoAlts: { problem: string };
  /** ColorLoop-first variant served on go.colorloop.ai (X-Rite kept discreet). */
  colorloop: { metaTitle: string; heroLede: string; ctaSecondary: string };
};

export const OFFSET360_COPY: Record<SiteLocale, Offset360Copy> = {
  zh: {
    metaTitle: 'Offset360 | 单张纸胶印闭环色彩控制',
    metaDescription: 'Offset360 将 X-Rite 的 IntelliTrax2 扫描与 MeasureColor 过程控制和报告功能，与 Rutherford ColorLoop 的印刷机闭环调墨功能整合在一起，适用于单张纸胶印。',
    heroLede: '单张纸胶印闭环色彩控制套装。在控制台前即可完成扫描、比对和校正。',
    watchFilm: '观看视频',
    talkToExpert: '联系专家',
    videoTitle: 'Offset360 单张纸胶印闭环色彩控制',
    problemEyebrow: '找出瓶颈',
    problemTitleMain: '色彩不稳定，问题可能出在',
    problemTitleEm: '印刷机旁的测量系统。',
    problemBody: '老旧或封闭的原厂测量系统容易造成色彩波动、耗材浪费，延长调机时间。Offset360 将机旁测量设备与现有印刷机连接起来，让调墨有据可依，无需更换印刷机。',
    ideaEyebrow: '解决方案',
    ideaTitle: '三款产品，组成一个闭环。',
    ideaLede: '两款 X-Rite 产品与一套 Rutherford 软件协同工作，由色彩专家持续提供技术支持。',
    learnMore: '了解详情',
    bundle: [
      { role: '机旁扫描', description: '台式自动扫描系统采用非接触方式，不到 10 秒即可读完整条色控条，支持窄至 2 毫米的色控条。', imageAlt: 'IntelliTrax2 扫描仪' },
      { role: '过程控制与报告', description: '在同一平台管理胶印、柔印和数字印刷。实时查看 ΔE、ChromaTrack 墨色密度调整建议及可供审核的报告。', imageAlt: '机长在印刷机控制台上使用 MeasureColor' },
      { role: '墨量预设与闭环调节', description: '系统将测量偏差转换为各墨区的墨键调整量，并自动发送到控制台。', imageAlt: 'iMac 上的 Rutherford ColorLoop 界面' },
    ],
    features: [
      {
        eyebrow: '测量',
        title: 'IntelliTrax2 自动读取印张上的色控条',
        body: '这台台式自动分光光度仪只需几秒即可扫描整张纸上的色控条。非接触式光学系统可避免蹭脏和划伤，前置传感器会自动对准色控条。选择 M0、M1 或 M3 测量条件后，一次扫描即可测量所有墨区。',
        chips: ['扫描时间 < 10 秒', '色控条宽度 ≥ 2 毫米', '45°/0° 测量几何条件', 'M0 / M1 / M3', '仪器间平均差异 0.3 ΔE', '非接触式'],
        imageAlt: 'IntelliTrax2 正在扫描印张',
      },
      {
        eyebrow: '过程控制',
        title: 'MeasureColor 根据测量值给出调墨建议',
        body: '胶印、柔印和数字印刷共用同一套客户端和服务器平台。在机长调节墨键前，ChromaTrack 就能算出最佳密度修正量和预计 ΔE。不到 30 秒即可设好作业。质量数据保存在您自己的服务器上，可生成适合审核的自定义报告。',
        chips: ['作业设置 < 30 秒', '实时 ΔE 和密度', 'ChromaTrack 调整建议', '导出 PQX · CXF · CGATS', '胶印 · 柔印 · 数字印刷'],
        imageAlt: 'Rutherford 印刷车间里的 Offset360 套装',
      },
      {
        eyebrow: '闭环控制',
        title: 'Rutherford ColorLoop 将调墨指令直接送到控制台',
        body: '印刷机启动前，系统会载入 CIP3 / CIP4 墨键预设。IntelliTrax2 扫描、MeasureColor 比对后，ColorLoop 将偏差换算成墨键调整量，直接发送至控制台。机长确认后，系统在整个印程中维持色彩稳定，适配主流品牌印刷机。',
        chips: ['CIP3 / CIP4 预设', '自动校正墨键', 'Heidelberg · Komori · KBA · Manroland', '支持多品牌印刷机'],
        imageAlt: 'Rutherford ColorLoop 运行界面',
      },
    ],
    stepsEyebrow: '工作原理',
    stepsTitle: 'Offset360 如何实现闭环控制',
    steps: [
      { title: '预设', body: '自动载入 CIP3 / CIP4 墨键预设，省去手动输入。' },
      { title: '扫描', body: 'IntelliTrax2 几秒内即可读取整条色控条。' },
      { title: '比对', body: 'MeasureColor 对照品牌标准色计算 ΔE，标出超出容差的墨区。' },
      { title: '校正', body: 'ColorLoop 将调整量发往控制台，机长确认后完成本轮校正。' },
    ],
    roiEyebrow: '投资回报',
    roiPrefix: '最高节省 ',
    roiSub: '相较于购置一套新的测量系统，Offset360 能降低初期投入。灵活的融资方案让您无需购买新印刷机即可升级色彩控制系统。',
    numberLabels: ['调机废张', '调机时间', '印刷过程中的色彩稳定性', '可追溯印张比例'],
    deployEyebrow: '部署流程',
    deployTitle: '从需求评估到上线，全程提供支持。',
    process: [
      { title: '沟通需求', body: 'X-Rite 色彩专家与 Rutherford 一同了解您的生产目标和现场遇到的色彩问题。' },
      { title: '评估与配置', body: '评估现有设备的兼容性，设计适合您的配置方案，并设定可量化的目标。' },
      { title: '验证与支持', body: '完成安装、人员培训和效果验证。若未达到目标，可选择终止项目。每年安排绩效审核，跟踪实际效果。' },
    ],
    includedEyebrow: '套装内容',
    includedTitle: '闭环控制所需的设备、软件与服务',
    included: ['IntelliTrax2 扫描系统', 'MeasureColor 过程控制软件', 'Rutherford ColorLoop 闭环控制技术', '色彩顾问支持', '年度绩效审核', '专业安装与培训'],
    reassurePre: 'Offset360 采用开放式设计，适配',
    reassureStrong: '各品牌印刷机及不同工作流程',
    reassurePost: '，无需绑定单一供应商或整体更换现有设备。',
    faqEyebrow: 'Offset360 常见问题',
    faqTitle: '关于 Offset360，您可能想了解',
    ctaEyebrow: '下一步',
    ctaTitle: '降低每次调机的损耗',
    ctaBody: '调机过程缺乏控制会浪费纸张、油墨和机时。花两分钟上传几张照片，即可免费检查兼容性。我们会在一个工作日内回复。',
    ctaPrimary: '免费检查兼容性',
    ctaSecondary: '前往 X-Rite 了解详情',
    breadcrumbHome: '首页',
    photoAlts: { problem: '机长在控制台前检查印张，前方是 IntelliTrax2 扫描仪' },
    colorloop: {
      metaTitle: 'ColorLoop | 单张纸胶印闭环色彩控制',
      heroLede: 'Rutherford 软件为印刷机提供闭环色彩控制，自动完成扫描、比对和校正。',
      ctaSecondary: '了解 ColorLoop',
    },
  },
  th: {
    metaTitle: 'Offset360 | ระบบควบคุมสีแบบวงปิดสำหรับงานออฟเซตป้อนแผ่น',
    metaDescription: 'Offset360 จาก X-Rite และ Rutherford รวมการสแกนด้วย IntelliTrax2 การควบคุมกระบวนการและรายงานผลด้วย MeasureColor และการปรับหมึกแบบวงปิดด้วย ColorLoop สำหรับเครื่องออฟเซตป้อนแผ่น',
    heroLede: 'ชุดควบคุมสีแบบวงปิดสำหรับงานออฟเซตป้อนแผ่น สแกน เปรียบเทียบ และปรับสีได้จากคอนโซล',
    watchFilm: 'ชมวิดีโอ',
    talkToExpert: 'คุยกับผู้เชี่ยวชาญ',
    videoTitle: 'Offset360 ระบบควบคุมสีแบบวงปิดสำหรับงานออฟเซตป้อนแผ่น',
    problemEyebrow: 'หาจุดที่ทำให้งานล่าช้า',
    problemTitleMain: 'ต้นเหตุที่สีไม่นิ่งอาจอยู่ที่',
    problemTitleEm: 'ระบบวัดสีหน้าเครื่องพิมพ์',
    problemBody: 'เครื่องมือวัดรุ่นเก่าหรือระบบของผู้ผลิตที่เชื่อมต่อกับอุปกรณ์อื่นไม่ได้อาจทำให้สีไม่สม่ำเสมอ สิ้นเปลืองวัสดุ และตั้งเครื่องนานขึ้น Offset360 เชื่อมระบบวัดสีเข้ากับเครื่องพิมพ์เดิม ช่วยให้ปรับหมึกตามค่าที่วัดได้โดยไม่ต้องซื้อเครื่องพิมพ์ใหม่',
    ideaEyebrow: 'แนวคิด',
    ideaTitle: 'สามระบบทำงานร่วมกันเป็นวงจรเดียว',
    ideaLede: 'ผลิตภัณฑ์สองรุ่นจาก X-Rite ทำงานร่วมกับซอฟต์แวร์ของ Rutherford ในกระบวนการเดียว โดยมีผู้เชี่ยวชาญคอยดูแลตลอดการใช้งาน',
    learnMore: 'ดูรายละเอียด',
    bundle: [
      { role: 'สแกนหน้าเครื่องพิมพ์', description: 'ระบบสแกนอัตโนมัติแบบตั้งโต๊ะ อ่านแถบควบคุมสีทั้งแถบในเวลาไม่ถึง 10 วินาทีโดยไม่สัมผัสกระดาษ รองรับแถบกว้างตั้งแต่ 2 มม.', imageAlt: 'เครื่องสแกน IntelliTrax2' },
      { role: 'ควบคุมกระบวนการและรายงานผล', description: 'ดูค่า ΔE แบบเรียลไทม์ คำแนะนำการปรับความเข้มหมึกจาก ChromaTrack และรายงานสำหรับการตรวจประเมิน ทั้งงานออฟเซต เฟล็กโซ และดิจิทัลในระบบเดียว', imageAlt: 'ช่างพิมพ์ใช้ MeasureColor ที่คอนโซลเครื่องพิมพ์' },
      { role: 'ตั้งหมึกล่วงหน้าและปรับแบบวงปิด', description: 'แปลงผลวัดเป็นค่าปรับคีย์หมึกแล้วส่งตรงไปยังคอนโซลโดยอัตโนมัติ', imageAlt: 'Rutherford ColorLoop บน iMac' },
    ],
    features: [
      {
        eyebrow: 'การวัดสี',
        title: 'IntelliTrax2 อ่านค่าสีจากแผ่นพิมพ์โดยอัตโนมัติ',
        body: 'เครื่องสเปกโตรโฟโตมิเตอร์อัตโนมัติแบบตั้งโต๊ะสแกนแถบควบคุมสีตลอดแนวแผ่นพิมพ์ในไม่กี่วินาที ระบบวัดแบบไม่สัมผัสป้องกันหมึกเลอะและรอยขีดข่วน เซนเซอร์ด้านหน้าจัดแนวแถบสีให้อัตโนมัติ เลือกเงื่อนไขการวัด M0, M1 หรือ M3 เพื่ออ่านค่าครบทุกโซนในการสแกนครั้งเดียว',
        chips: ['สแกน < 10 วินาที', 'แถบกว้างตั้งแต่ 2 มม.', 'มุมวัด 45°/0°', 'M0 / M1 / M3', 'ความต่างระหว่างเครื่องเฉลี่ย 0.3 ΔE', 'ไม่สัมผัสแผ่นพิมพ์'],
        imageAlt: 'IntelliTrax2 กำลังสแกนแผ่นพิมพ์',
      },
      {
        eyebrow: 'การควบคุมกระบวนการ',
        title: 'MeasureColor แนะนำวิธีปรับหมึกจากผลวัด',
        body: 'แพลตฟอร์มแบบไคลเอนต์และเซิร์ฟเวอร์รองรับงานออฟเซต เฟล็กโซ และดิจิทัล ChromaTrack คำนวณค่าปรับความเข้มหมึกที่เหมาะสมและค่า ΔE ที่คาดไว้ก่อนช่างพิมพ์ปรับคีย์ ตั้งค่างานได้ในเวลาไม่ถึง 30 วินาที ข้อมูลคุณภาพเก็บไว้บนเซิร์ฟเวอร์ของคุณและนำไปออกรายงานสำหรับการตรวจประเมินได้ตามต้องการ',
        chips: ['ตั้งค่างาน < 30 วินาที', 'ΔE และความเข้มแบบเรียลไทม์', 'คำแนะนำจาก ChromaTrack', 'ส่งออก PQX · CXF · CGATS', 'ออฟเซต · เฟล็กโซ · ดิจิทัล'],
        imageAlt: 'ชุด Offset360 ในโรงพิมพ์ของ Rutherford',
      },
      {
        eyebrow: 'ระบบวงปิด',
        title: 'Rutherford ColorLoop ส่งค่าปรับหมึกตรงไปยังคอนโซล',
        body: 'ระบบโหลดค่าคีย์หมึกล่วงหน้าจาก CIP3 / CIP4 ก่อนเริ่มเดินเครื่อง เมื่อ IntelliTrax2 วัดสีและ MeasureColor เปรียบเทียบผลแล้ว ColorLoop จะแปลงค่าความคลาดเคลื่อนเป็นค่าปรับคีย์หมึกส่งไปยังคอนโซล ช่างพิมพ์ยืนยันการปรับเพื่อรักษาสีให้คงที่ตลอดงาน รองรับเครื่องพิมพ์ยี่ห้อหลัก ๆ',
        chips: ['ตั้งค่าล่วงหน้าด้วย CIP3 / CIP4', 'ปรับคีย์หมึกอัตโนมัติ', 'Heidelberg · Komori · KBA · Manroland', 'รองรับหลายยี่ห้อ'],
        imageAlt: 'หน้าจอ Rutherford ColorLoop ขณะทำงาน',
      },
    ],
    stepsEyebrow: 'วิธีทำงาน',
    stepsTitle: 'วงจรการทำงานของ Offset360',
    steps: [
      { title: 'ตั้งค่าล่วงหน้า', body: 'โหลดค่าคีย์หมึกจาก CIP3 / CIP4 โดยอัตโนมัติ ไม่ต้องกรอกทีละค่า' },
      { title: 'สแกน', body: 'IntelliTrax2 อ่านแถบควบคุมสีตลอดแนวแผ่นพิมพ์ในไม่กี่วินาที' },
      { title: 'เปรียบเทียบ', body: 'MeasureColor คำนวณค่า ΔE เทียบกับสีมาตรฐานของแบรนด์และระบุโซนที่เกินเกณฑ์' },
      { title: 'ปรับหมึก', body: 'ColorLoop ส่งค่าปรับไปที่คอนโซล เมื่อช่างพิมพ์ยืนยันก็ครบหนึ่งรอบการควบคุมสี' },
    ],
    roiEyebrow: 'ผลตอบแทนจากการลงทุน',
    roiPrefix: 'สูงสุด ',
    roiSub: 'ลดค่าใช้จ่ายเริ่มต้นเมื่อเทียบกับการซื้อระบบวัดสีใหม่ Offset360 มีทางเลือกด้านการเงินที่ยืดหยุ่น ช่วยให้คุณปรับปรุงระบบควบคุมสีได้โดยไม่ต้องซื้อเครื่องพิมพ์ใหม่',
    numberLabels: ['กระดาษเสียตอนตั้งเครื่อง', 'เวลาตั้งเครื่อง', 'ความคงที่ของสีระหว่างพิมพ์', 'แผ่นพิมพ์ที่ตรวจสอบย้อนกลับได้'],
    deployEyebrow: 'การติดตั้ง',
    deployTitle: 'มีผู้เชี่ยวชาญดูแลทุกขั้นตอน',
    process: [
      { title: 'กำหนดเป้าหมายร่วมกัน', body: 'ผู้เชี่ยวชาญด้านสีจาก X-Rite และ Rutherford ทำความเข้าใจเป้าหมายการผลิตและปัญหาสีที่พบจริงในโรงพิมพ์ของคุณ' },
      { title: 'ประเมินและออกแบบระบบ', body: 'ตรวจสอบความเข้ากันได้ของอุปกรณ์เดิม เลือกชุดอุปกรณ์ที่เหมาะสม และกำหนดเป้าหมายที่วัดผลได้' },
      { title: 'ทดสอบและดูแลต่อเนื่อง', body: 'ทีมงานติดตั้ง ฝึกอบรม และตรวจผลการใช้งาน หากไม่ถึงเป้าหมาย คุณเลือกยุติโครงการได้ เราตรวจประเมินทุกปีเพื่อติดตามประสิทธิภาพ' },
    ],
    includedEyebrow: 'สิ่งที่รวมในชุด',
    includedTitle: 'อุปกรณ์ ซอฟต์แวร์ และบริการสำหรับระบบวงปิด',
    included: ['ระบบสแกน IntelliTrax2', 'ซอฟต์แวร์ควบคุมกระบวนการ MeasureColor', 'เทคโนโลยีควบคุมสีแบบวงปิดของ Rutherford ColorLoop', 'บริการที่ปรึกษาด้านสี', 'การตรวจประเมินประสิทธิภาพประจำปี', 'การติดตั้งและฝึกอบรมโดยผู้เชี่ยวชาญ'],
    reassurePre: 'Offset360 ออกแบบเป็นระบบเปิด ใช้ได้กับ',
    reassureStrong: 'เครื่องพิมพ์ทุกยี่ห้อและทุกขั้นตอนการผลิต',
    reassurePost: ' โดยไม่ผูกกับผู้ผลิตรายเดียวหรือเปลี่ยนอุปกรณ์เดิมทั้งชุด',
    faqEyebrow: 'คำถามที่พบบ่อย',
    faqTitle: 'ข้อสงสัยเกี่ยวกับ Offset360',
    ctaEyebrow: 'ขั้นตอนต่อไป',
    ctaTitle: 'ลดต้นทุนทุกครั้งที่ตั้งเครื่อง',
    ctaBody: 'การตั้งเครื่องที่ควบคุมสีได้ไม่ดีทำให้เสียกระดาษ หมึก และเวลาเดินเครื่อง ใช้เวลาเพียง 2 นาทีส่งรูปไม่กี่รูปให้เราตรวจสอบความเข้ากันได้ฟรี เราจะตอบกลับภายใน 1 วันทำการ',
    ctaPrimary: 'ตรวจสอบความเข้ากันได้ฟรี',
    ctaSecondary: 'ดูเพิ่มเติมที่ X-Rite',
    breadcrumbHome: 'หน้าแรก',
    photoAlts: { problem: 'ช่างพิมพ์ตรวจแผ่นพิมพ์ที่คอนโซล มีเครื่องสแกน IntelliTrax2 อยู่ด้านหน้า' },
    colorloop: {
      metaTitle: 'ColorLoop | ระบบควบคุมสีแบบวงปิดสำหรับงานออฟเซตป้อนแผ่น',
      heroLede: 'ซอฟต์แวร์จาก Rutherford ควบคุมสีแบบวงปิดบนเครื่องพิมพ์ของคุณ สแกน เปรียบเทียบ และปรับหมึกโดยอัตโนมัติ',
      ctaSecondary: 'รู้จัก ColorLoop',
    },
  },
  en: {
    metaTitle: 'Offset360 | Closed-loop color for sheetfed offset',
    metaDescription:
      'Offset360 is the X-Rite + Rutherford closed-loop bundle for sheetfed offset: IntelliTrax2 scanning, MeasureColor reporting, and Rutherford ColorLoop closed-loop control on the press.',
    heroLede: 'The closed-loop bundle for sheetfed offset. Scan, compare, correct, without leaving the console.',
    watchFilm: 'Watch the film',
    talkToExpert: 'Talk to an expert',
    videoTitle: 'Offset360, closed-loop color for sheetfed offset',
    problemEyebrow: 'The real bottleneck',
    problemTitleMain: 'Often the problem isn’t the press.',
    problemTitleEm: 'It’s the reading system in front of it.',
    problemBody:
      'Obsolete or closed OEM measurement tools leave color inconsistent, waste material and stretch every makeready. Offset360 replaces guesswork with a connected, press-side reading system, without buying a new press.',
    ideaEyebrow: 'The idea',
    ideaTitle: 'Three pieces. One loop.',
    ideaLede:
      'Two best-in-class X-Rite products and one Rutherford software, combined into a single workflow, plus the expert support to keep it performing.',
    learnMore: 'Learn more',
    bundle: [
      {
        role: 'Press-side scanning',
        description:
          'The first desktop automated scanning system. Reads a full color bar in under ten seconds, bars down to 2 mm, contactless.',
        imageAlt: 'IntelliTrax2 scanner',
      },
      {
        role: 'Process control & reporting',
        description:
          'One platform for offset, flexo and digital. Real-time ΔE, ChromaTrack ink-density guidance, audit-ready reports.',
        imageAlt: 'Operator running MeasureColor at the press console',
      },
      {
        role: 'Closed-loop presetting',
        description:
          'Turns measurement data into ink-key corrections and pushes them to the console. The loop closes, automatically.',
        imageAlt: 'Rutherford ColorLoop on an iMac',
      },
    ],
    features: [
      {
        eyebrow: 'Reading',
        title: 'IntelliTrax2 reads the sheet, not the operator’s eye.',
        body:
          'A desktop automated spectrophotometer that scans the full control strip across the sheet in seconds. Contactless optics prevent smudges and scratches, a look-ahead sensor aligns the bar automatically, and every zone is captured under M0, M1 or M3 in a single pass.',
        chips: ['Scan < 10 s', 'Bars from 2 mm', '45°/0° geometry', 'M0 / M1 / M3', 'Inter-instrument 0.3 ΔE avg', 'Non-contact'],
        imageAlt: 'IntelliTrax2 scanning a printed sheet',
      },
      {
        eyebrow: 'Process control',
        title: 'MeasureColor turns measurements into decisions.',
        body:
          'A client-server platform unifying offset, flexo and digital. ChromaTrack calculates the optimal ink-density correction and the expected ΔE before the operator touches a key. Jobs set up in under 30 seconds, and quality data flows into customizable, audit-ready reports, your data, on your server.',
        chips: ['Job setup < 30 s', 'Real-time ΔE / density', 'ChromaTrack guidance', 'PQX · CXF · CGATS export', 'Offset · flexo · digital'],
        imageAlt: 'Offset360 bundle in a Rutherford pressroom',
      },
      {
        eyebrow: 'Closed-loop',
        title: 'Rutherford ColorLoop closes the loop on the console.',
        body:
          'CIP3 / CIP4 presets load before the press starts. As IntelliTrax2 and MeasureColor read and compare, ColorLoop converts the deltas into ink-key corrections and pushes them straight to the console. The operator validates, and the press holds color through the run, on any major press brand.',
        chips: ['CIP3 / CIP4 presetting', 'Automatic ink-key correction', 'Heidelberg · Komori · KBA · Manroland', 'Press-agnostic'],
        imageAlt: 'Rutherford ColorLoop interface in action',
      },
    ],
    stepsEyebrow: 'How it runs',
    stepsTitle: 'The Offset360 loop.',
    steps: [
      { title: 'Preset', body: 'CIP3 / CIP4 ink-key presets load automatically. No manual punch-in.' },
      { title: 'Scan', body: 'IntelliTrax2 reads the color bar across the sheet in seconds.' },
      { title: 'Compare', body: 'MeasureColor computes ΔE against the brand reference and flags out-of-tolerance zones.' },
      { title: 'Correct', body: 'ColorLoop pushes the corrections to the console. The operator validates. The loop closes.' },
    ],
    roiEyebrow: 'Return on investment',
    roiPrefix: 'up to ',
    roiSub:
      'lower initial cost than a new measurement setup, Offset360 modernizes color control through flexible financing, with no new-press investment.',
    numberLabels: ['Makeready waste', 'Setup time', 'In-run color stability', 'Traceable sheets'],
    deployEyebrow: 'How we deploy it',
    deployTitle: 'A guided rollout, not a drop-shipment.',
    process: [
      {
        title: 'Connect & collaborate',
        body: 'X-Rite color experts and Rutherford map your production objectives and your real color challenges, together.',
      },
      {
        title: 'Assess & configure',
        body: 'Your current setup is evaluated for compatibility, the ideal configuration is designed, and measurable performance targets are set.',
      },
      {
        title: 'Proof of concept & support',
        body: 'Installation, team training and results validation. Targets not met? You can stop. Annual audits keep performance on track.',
      },
    ],
    includedEyebrow: 'What’s included',
    includedTitle: 'Everything to run a closed loop.',
    included: [
      'IntelliTrax2 scanning system',
      'MeasureColor process-control software',
      'Rutherford ColorLoop closed-loop technology',
      'Expert color-consultant support',
      'Annual performance audit, included',
      'Professional installation & training',
    ],
    reassurePre: 'Open and flexible by design. Offset360 works with ',
    reassureStrong: 'any press brand and any workflow',
    reassurePost: ', no vendor lock-in, no rip-and-replace.',
    faqEyebrow: 'Offset360 FAQ',
    faqTitle: 'Offset360, answered.',
    ctaEyebrow: 'Next step',
    ctaTitle: 'Stop losing money on makeready.',
    ctaBody:
      'Every uncontrolled makeready costs sheets, ink and press time. Check your press eligibility for free: a few photos, two minutes, answer within one business day.',
    ctaPrimary: 'Test your eligibility for free',
    ctaSecondary: 'Learn more on X-Rite',
    breadcrumbHome: 'Home',
    photoAlts: {
      problem: 'Operator checking a printed sheet at the console, IntelliTrax2 scanner in the foreground',
    },
    colorloop: {
      metaTitle: 'ColorLoop | Closed-loop color control for sheetfed offset',
      heroLede: 'The Rutherford software that closes the loop on your press. Scan, compare, correct, automatically.',
      ctaSecondary: 'Discover ColorLoop',
    },
  },

  fr: {
    metaTitle: 'Offset360 | Couleur closed-loop pour offset feuille à feuille',
    metaDescription:
      'Offset360 est le bundle closed-loop X-Rite + Rutherford pour l’offset feuille à feuille : lecture IntelliTrax2, reporting MeasureColor et contrôle closed-loop Rutherford ColorLoop sur la presse.',
    heroLede: 'Le bundle closed-loop pour l’offset feuille à feuille. Mesurer, comparer, corriger, sans quitter le pupitre.',
    watchFilm: 'Voir le film',
    talkToExpert: 'Parlez à un expert',
    videoTitle: 'Offset360, la couleur closed-loop pour offset feuille à feuille',
    problemEyebrow: 'Le vrai goulot d’étranglement',
    problemTitleMain: 'Souvent, le problème ne vient pas de la presse.',
    problemTitleEm: 'C’est le système de lecture placé devant.',
    problemBody:
      'Des outils de mesure OEM obsolètes ou fermés entraînent une couleur instable, gaspillent de la matière et allongent chaque calage. Offset360 remplace l’à-peu-près par un système de lecture connecté au pied de la presse, sans acheter de nouvelle presse.',
    ideaEyebrow: 'L’idée',
    ideaTitle: 'Trois briques. Un closed-loop.',
    ideaLede:
      'Deux produits X-Rite de référence et un logiciel Rutherford, réunis dans un seul workflow, plus l’accompagnement expert pour le maintenir performant.',
    learnMore: 'En savoir plus',
    bundle: [
      {
        role: 'Lecture au pied de la presse',
        description:
          'Le premier système de lecture automatisé de table. Lit une bande de contrôle complète en moins de dix secondes, bandes dès 2 mm de hauteur, sans contact.',
        imageAlt: 'Scanner IntelliTrax2',
      },
      {
        role: 'Contrôle du process & reporting',
        description:
          'Une plateforme unique pour offset, flexo et numérique. ΔE en temps réel, guidage densité ChromaTrack, rapports prêts pour l’audit.',
        imageAlt: 'Opérateur utilisant MeasureColor au pupitre de la presse',
      },
      {
        role: 'Préréglage closed-loop',
        description:
          'Transforme les mesures en corrections de vis d’encrier et les envoie au pupitre. La boucle se ferme, automatiquement.',
        imageAlt: 'Rutherford ColorLoop sur un iMac',
      },
    ],
    features: [
      {
        eyebrow: 'Lecture',
        title: 'IntelliTrax2 lit la feuille, pas l’œil de l’opérateur.',
        body:
          'Un spectrophotomètre automatisé de table qui lit la bande de contrôle complète sur toute la feuille en quelques secondes. L’optique sans contact évite maculage et rayures, un capteur d’anticipation aligne la barre automatiquement, et chaque zone est mesurée en M0, M1 ou M3 en un seul passage.',
        chips: ['Scan < 10 s', 'Barres dès 2 mm', 'Géométrie 45°/0°', 'M0 / M1 / M3', 'Inter-instruments 0,3 ΔE moy.', 'Sans contact'],
        imageAlt: 'IntelliTrax2 en train de lire une feuille imprimée',
      },
      {
        eyebrow: 'Contrôle du process',
        title: 'MeasureColor transforme les mesures en décisions.',
        body:
          'Une plateforme client-serveur qui unifie offset, flexo et numérique. ChromaTrack calcule la correction de densité optimale et le ΔE attendu avant même que l’opérateur ne touche une clé. Les travaux se paramètrent en moins de 30 secondes, et les données qualité alimentent des rapports personnalisables prêts pour l’audit, vos données, sur votre serveur.',
        chips: ['Travail configuré < 30 s', 'ΔE / densité en temps réel', 'Guidage ChromaTrack', 'Export PQX · CXF · CGATS', 'Offset · flexo · numérique'],
        imageAlt: 'Bundle Offset360 dans un atelier Rutherford',
      },
      {
        eyebrow: 'Closed-loop',
        title: 'Rutherford ColorLoop assure le closed-loop au pupitre.',
        body:
          'Les préréglages CIP3 / CIP4 se chargent avant le démarrage de la presse. Pendant qu’IntelliTrax2 et MeasureColor lisent et comparent, ColorLoop convertit les écarts en corrections de vis d’encrier et les envoie directement au pupitre. L’opérateur valide, et la presse tient la couleur pendant tout le tirage, sur toutes les grandes marques de presses.',
        chips: ['Préréglage CIP3 / CIP4', 'Correction automatique des vis d’encrier', 'Heidelberg · Komori · KBA · Manroland', 'Toutes marques de presses'],
        imageAlt: 'Interface Rutherford ColorLoop en action',
      },
    ],
    stepsEyebrow: 'Le fonctionnement',
    stepsTitle: 'Le closed-loop Offset360.',
    steps: [
      { title: 'Préréglage', body: 'Les préréglages de vis d’encrier CIP3 / CIP4 se chargent automatiquement. Aucune saisie manuelle.' },
      { title: 'Lecture', body: 'IntelliTrax2 lit la barre de contrôle sur toute la feuille en quelques secondes.' },
      { title: 'Comparaison', body: 'MeasureColor calcule le ΔE par rapport à la référence de la marque et signale les zones hors tolérance.' },
      { title: 'Correction', body: 'ColorLoop envoie les corrections au pupitre. L’opérateur valide. La boucle est bouclée.' },
    ],
    roiEyebrow: 'Retour sur investissement',
    roiPrefix: 'jusqu’à ',
    roiSub:
      'de coût initial en moins par rapport à un nouveau système de mesure. Offset360 modernise le contrôle couleur grâce à un financement flexible, sans investir dans une nouvelle presse.',
    numberLabels: ['Gâche au calage', 'Temps de calage', 'Stabilité couleur en tirage', 'Feuilles traçables'],
    deployEyebrow: 'Le déploiement',
    deployTitle: 'Un déploiement accompagné, pas une simple livraison.',
    process: [
      {
        title: 'Connecter & collaborer',
        body: 'Les experts couleur X-Rite et Rutherford définissent avec vous vos objectifs de production et vos vrais enjeux couleur.',
      },
      {
        title: 'Évaluer & configurer',
        body: 'La compatibilité de votre installation actuelle est évaluée, la configuration idéale est conçue, et des objectifs de performance mesurables sont fixés.',
      },
      {
        title: 'Preuve de concept & accompagnement',
        body: 'Installation, formation des équipes et validation des résultats. Objectifs non atteints ? Vous pouvez arrêter. Des audits annuels maintiennent la performance.',
      },
    ],
    includedEyebrow: 'Ce qui est inclus',
    includedTitle: 'Tout pour faire tourner le closed-loop.',
    included: [
      'Système de lecture IntelliTrax2',
      'Logiciel de contrôle du process MeasureColor',
      'Technologie closed-loop Rutherford ColorLoop',
      'Accompagnement par un expert couleur',
      'Audit de performance annuel, inclus',
      'Installation professionnelle & formation',
    ],
    reassurePre: 'Ouvert et flexible par conception. Offset360 fonctionne avec ',
    reassureStrong: 'toutes les marques de presses et tous les workflows',
    reassurePost: ', sans dépendance fournisseur, sans tout remplacer.',
    faqEyebrow: 'FAQ Offset360',
    faqTitle: 'Offset360, en clair.',
    ctaEyebrow: 'Prochaine étape',
    ctaTitle: 'Arrêtez de perdre de l’argent au calage.',
    ctaBody:
      'Chaque calage non maîtrisé coûte des feuilles, de l’encre et du temps machine. Testez gratuitement l’éligibilité de votre presse : quelques photos, deux minutes, réponse sous un jour ouvré.',
    ctaPrimary: 'Testez gratuitement votre éligibilité',
    ctaSecondary: 'En savoir plus sur X-Rite',
    breadcrumbHome: 'Accueil',
    photoAlts: {
      problem: 'Opérateur contrôlant une feuille imprimée au pupitre, scanner IntelliTrax2 au premier plan',
    },
    colorloop: {
      metaTitle: 'ColorLoop | Contrôle couleur closed-loop pour offset feuille à feuille',
      heroLede: 'Le logiciel Rutherford qui assure le closed-loop sur votre presse. Mesurer, comparer, corriger, automatiquement.',
      ctaSecondary: 'Découvrir ColorLoop',
    },
  },

  de: {
    metaTitle: 'Offset360 | Closed-Loop-Farbe für den Bogenoffset',
    metaDescription:
      'Offset360 ist das X-Rite + Rutherford Closed-Loop-Paket für den Bogenoffset: IntelliTrax2-Messung, MeasureColor-Reporting und Rutherford ColorLoop Closed-Loop-Steuerung an der Druckmaschine.',
    heroLede: 'Das Closed-Loop-Paket für den Bogenoffset. Messen, vergleichen, korrigieren, ohne das Druckpult zu verlassen.',
    watchFilm: 'Film ansehen',
    talkToExpert: 'Sprechen Sie mit einem Experten',
    videoTitle: 'Offset360, Closed-Loop-Farbe für den Bogenoffset',
    problemEyebrow: 'Der wahre Engpass',
    problemTitleMain: 'Oft liegt das Problem nicht an der Druckmaschine.',
    problemTitleEm: 'Sondern am Messsystem davor.',
    problemBody:
      'Veraltete oder geschlossene OEM-Messsysteme führen zu instabiler Farbe, Makulatur und längerem Einrichten. Offset360 ersetzt das Rätselraten durch ein vernetztes Messsystem direkt an der Druckmaschine, ohne eine neue Maschine kaufen zu müssen.',
    ideaEyebrow: 'Die Idee',
    ideaTitle: 'Drei Komponenten. Ein Loop.',
    ideaLede:
      'Zwei führende X-Rite-Produkte und eine Rutherford-Software, vereint in einem Workflow, plus Experten-Support, damit alles leistungsfähig bleibt.',
    learnMore: 'Mehr erfahren',
    bundle: [
      {
        role: 'Messung an der Druckmaschine',
        description:
          'Das erste automatisierte Desktop-Messsystem. Liest einen kompletten Farbkontrollstreifen in unter zehn Sekunden, Streifen bis 2 mm, berührungslos.',
        imageAlt: 'IntelliTrax2-Scanner',
      },
      {
        role: 'Prozesskontrolle & Reporting',
        description:
          'Eine Plattform für Offset, Flexo und Digital. ΔE in Echtzeit, ChromaTrack-Dichteführung, auditfähige Reports.',
        imageAlt: 'Bediener mit MeasureColor am Druckpult',
      },
      {
        role: 'Closed-Loop-Voreinstellung',
        description:
          'Wandelt Messdaten in Farbzonen-Korrekturen um und sendet sie ans Druckpult. Der Loop schließt sich, automatisch.',
        imageAlt: 'Rutherford ColorLoop auf einem iMac',
      },
    ],
    features: [
      {
        eyebrow: 'Messung',
        title: 'IntelliTrax2 liest den Bogen, nicht das Auge des Bedieners.',
        body:
          'Ein automatisiertes Desktop-Spektralfotometer, das den kompletten Kontrollstreifen über den ganzen Bogen in Sekunden misst. Berührungslose Optik verhindert Verschmieren und Kratzer, ein Look-Ahead-Sensor richtet den Streifen automatisch aus, und jede Zone wird in einem Durchgang unter M0, M1 oder M3 erfasst.',
        chips: ['Scan < 10 s', 'Streifen ab 2 mm', '45°/0°-Geometrie', 'M0 / M1 / M3', 'Inter-Instrument Ø 0,3 ΔE', 'Berührungslos'],
        imageAlt: 'IntelliTrax2 beim Messen eines Druckbogens',
      },
      {
        eyebrow: 'Prozesskontrolle',
        title: 'MeasureColor macht aus Messungen Entscheidungen.',
        body:
          'Eine Client-Server-Plattform, die Offset, Flexo und Digital vereint. ChromaTrack berechnet die optimale Dichtekorrektur und das erwartete ΔE, bevor der Bediener eine Taste berührt. Jobs sind in unter 30 Sekunden angelegt, und Qualitätsdaten fließen in anpassbare, auditfähige Reports, Ihre Daten, auf Ihrem Server.',
        chips: ['Jobanlage < 30 s', 'ΔE / Dichte in Echtzeit', 'ChromaTrack-Empfehlungen', 'PQX · CXF · CGATS-Export', 'Offset · Flexo · Digital'],
        imageAlt: 'Offset360-Paket in einer Rutherford-Druckerei',
      },
      {
        eyebrow: 'Closed-Loop',
        title: 'Rutherford ColorLoop schließt den Loop am Druckpult.',
        body:
          'CIP3 / CIP4-Voreinstellungen laden, bevor die Druckmaschine anläuft. Während IntelliTrax2 und MeasureColor messen und vergleichen, wandelt ColorLoop die Abweichungen in Farbzonen-Korrekturen um und sendet sie direkt ans Druckpult. Der Bediener bestätigt, und die Maschine hält die Farbe über die gesamte Auflage, auf allen großen Maschinenfabrikaten.',
        chips: ['CIP3 / CIP4-Voreinstellung', 'Automatische Farbzonen-Korrektur', 'Heidelberg · Komori · KBA · Manroland', 'Herstellerunabhängig'],
        imageAlt: 'Rutherford ColorLoop-Oberfläche in Aktion',
      },
    ],
    stepsEyebrow: 'So läuft es',
    stepsTitle: 'Der Offset360-Loop.',
    steps: [
      { title: 'Voreinstellung', body: 'CIP3 / CIP4-Farbzonen-Voreinstellungen laden automatisch. Keine manuelle Eingabe.' },
      { title: 'Messung', body: 'IntelliTrax2 liest den Farbkontrollstreifen über den ganzen Bogen in Sekunden.' },
      { title: 'Vergleich', body: 'MeasureColor berechnet das ΔE gegen die Markenreferenz und markiert Zonen außerhalb der Toleranz.' },
      { title: 'Korrektur', body: 'ColorLoop sendet die Korrekturen ans Druckpult. Der Bediener bestätigt. Der Loop schließt sich.' },
    ],
    roiEyebrow: 'Return on Investment',
    roiPrefix: 'bis zu ',
    roiSub:
      'geringere Anfangskosten als ein neues Messsystem. Offset360 modernisiert die Farbsteuerung über flexible Finanzierung, ohne Investition in eine neue Druckmaschine.',
    numberLabels: ['Einrichtungs-Makulatur', 'Einrichtungszeit', 'Farbstabilität im Fortdruck', 'Rückverfolgbare Bogen'],
    deployEyebrow: 'So führen wir es ein',
    deployTitle: 'Ein begleiteter Rollout, keine bloße Lieferung.',
    process: [
      {
        title: 'Verbinden & zusammenarbeiten',
        body: 'X-Rite-Farbexperten und Rutherford erfassen gemeinsam Ihre Produktionsziele und Ihre realen Farbherausforderungen.',
      },
      {
        title: 'Bewerten & konfigurieren',
        body: 'Ihre aktuelle Installation wird auf Kompatibilität geprüft, die ideale Konfiguration entworfen und messbare Leistungsziele werden festgelegt.',
      },
      {
        title: 'Proof of Concept & Support',
        body: 'Installation, Teamschulung und Ergebnisvalidierung. Ziele nicht erreicht? Sie können aussteigen. Jährliche Audits halten die Leistung auf Kurs.',
      },
    ],
    includedEyebrow: 'Was enthalten ist',
    includedTitle: 'Alles für den Closed-Loop.',
    included: [
      'IntelliTrax2-Messsystem',
      'MeasureColor-Prozesskontrollsoftware',
      'Rutherford ColorLoop Closed-Loop-Technologie',
      'Begleitung durch Farbexperten',
      'Jährliches Performance-Audit, inklusive',
      'Professionelle Installation & Schulung',
    ],
    reassurePre: 'Offen und flexibel konzipiert. Offset360 funktioniert mit ',
    reassureStrong: 'jedem Maschinenfabrikat und jedem Workflow',
    reassurePost: ', ohne Herstellerbindung, ohne Komplettaustausch.',
    faqEyebrow: 'Offset360 FAQ',
    faqTitle: 'Offset360, erklärt.',
    ctaEyebrow: 'Nächster Schritt',
    ctaTitle: 'Schluss mit Geldverlust beim Einrichten.',
    ctaBody:
      'Jedes unkontrollierte Einrichten kostet Bogen, Farbe und Maschinenzeit. Prüfen Sie kostenlos die Eignung Ihrer Druckmaschine: ein paar Fotos, zwei Minuten, Antwort innerhalb eines Werktags.',
    ctaPrimary: 'Eignung kostenlos prüfen',
    ctaSecondary: 'Mehr auf X-Rite erfahren',
    breadcrumbHome: 'Startseite',
    photoAlts: {
      problem: 'Bediener prüft einen Druckbogen am Druckpult, IntelliTrax2-Scanner im Vordergrund',
    },
    colorloop: {
      metaTitle: 'ColorLoop | Closed-Loop-Farbregelung für den Bogenoffset',
      heroLede: 'Die Rutherford-Software, die den Loop an Ihrer Druckmaschine schließt. Messen, vergleichen, korrigieren, automatisch.',
      ctaSecondary: 'ColorLoop entdecken',
    },
  },

  it: {
    metaTitle: 'Offset360 | Colore closed-loop per offset foglio',
    metaDescription:
      'Offset360 è il bundle closed-loop X-Rite + Rutherford per l’offset foglio: lettura IntelliTrax2, reporting MeasureColor e controllo closed-loop Rutherford ColorLoop sulla macchina.',
    heroLede: 'Il bundle closed-loop per l’offset foglio. Misurare, confrontare, correggere, senza lasciare il pulpito.',
    watchFilm: 'Guarda il video',
    talkToExpert: 'Parla con un esperto',
    videoTitle: 'Offset360, colore closed-loop per offset foglio',
    problemEyebrow: 'Il vero collo di bottiglia',
    problemTitleMain: 'Spesso il problema non è la macchina da stampa.',
    problemTitleEm: 'È il sistema di lettura che le sta davanti.',
    problemBody:
      'Strumenti di misura OEM obsoleti o chiusi rendono il colore incostante, sprecano materiale e allungano ogni avviamento. Offset360 sostituisce le approssimazioni con un sistema di lettura connesso a bordo macchina, senza acquistare una nuova macchina da stampa.',
    ideaEyebrow: 'L’idea',
    ideaTitle: 'Tre elementi. Un loop.',
    ideaLede:
      'Due prodotti X-Rite di riferimento e un software Rutherford, riuniti in un unico workflow, più il supporto esperto per mantenerlo performante.',
    learnMore: 'Scopri di più',
    bundle: [
      {
        role: 'Lettura a bordo macchina',
        description:
          'Il primo sistema di scansione automatizzato da banco. Legge una barra colore completa in meno di dieci secondi, barre fino a 2 mm, senza contatto.',
        imageAlt: 'Scanner IntelliTrax2',
      },
      {
        role: 'Controllo di processo & reporting',
        description:
          'Una piattaforma per offset, flexo e digitale. ΔE in tempo reale, guida densità ChromaTrack, report pronti per l’audit.',
        imageAlt: 'Operatore con MeasureColor al pulpito di stampa',
      },
      {
        role: 'Preset closed-loop',
        description:
          'Trasforma le misure in correzioni delle chiavi di inchiostro e le invia al pulpito. Il loop si chiude, automaticamente.',
        imageAlt: 'Rutherford ColorLoop su un iMac',
      },
    ],
    features: [
      {
        eyebrow: 'Lettura',
        title: 'IntelliTrax2 legge il foglio, non l’occhio dell’operatore.',
        body:
          'Uno spettrofotometro automatizzato da banco che legge l’intera striscia di controllo sul foglio in pochi secondi. L’ottica senza contatto evita sbavature e graffi, un sensore look-ahead allinea la barra automaticamente e ogni zona viene acquisita in M0, M1 o M3 in un solo passaggio.',
        chips: ['Scan < 10 s', 'Barre da 2 mm', 'Geometria 45°/0°', 'M0 / M1 / M3', 'Inter-strumento 0,3 ΔE medio', 'Senza contatto'],
        imageAlt: 'IntelliTrax2 mentre legge un foglio stampato',
      },
      {
        eyebrow: 'Controllo di processo',
        title: 'MeasureColor trasforma le misure in decisioni.',
        body:
          'Una piattaforma client-server che unifica offset, flexo e digitale. ChromaTrack calcola la correzione di densità ottimale e il ΔE atteso prima ancora che l’operatore tocchi una chiave. I job si configurano in meno di 30 secondi e i dati qualità alimentano report personalizzabili e pronti per l’audit: i dati restano in azienda, sul proprio server.',
        chips: ['Configurazione job < 30 s', 'ΔE / densità in tempo reale', 'Guida ChromaTrack', 'Export PQX · CXF · CGATS', 'Offset · flexo · digitale'],
        imageAlt: 'Bundle Offset360 in una sala stampa Rutherford',
      },
      {
        eyebrow: 'Closed-loop',
        title: 'Rutherford ColorLoop chiude il loop al pulpito.',
        body:
          'I preset CIP3 / CIP4 si caricano prima dell’avvio della macchina. Mentre IntelliTrax2 e MeasureColor leggono e confrontano, ColorLoop converte gli scostamenti in correzioni delle chiavi di inchiostro e le invia direttamente al pulpito. L’operatore convalida e la macchina mantiene il colore per tutta la tiratura, su tutte le principali marche di macchine.',
        chips: ['Preset CIP3 / CIP4', 'Correzione automatica chiavi di inchiostro', 'Heidelberg · Komori · KBA · Manroland', 'Indipendente dalla macchina'],
        imageAlt: 'Interfaccia Rutherford ColorLoop in azione',
      },
    ],
    stepsEyebrow: 'Come funziona',
    stepsTitle: 'Il loop Offset360.',
    steps: [
      { title: 'Preset', body: 'I preset CIP3 / CIP4 delle chiavi di inchiostro si caricano automaticamente. Nessun inserimento manuale.' },
      { title: 'Lettura', body: 'IntelliTrax2 legge la barra colore su tutto il foglio in pochi secondi.' },
      { title: 'Confronto', body: 'MeasureColor calcola il ΔE rispetto al riferimento del brand e segnala le zone fuori tolleranza.' },
      { title: 'Correzione', body: 'ColorLoop invia le correzioni al pulpito. L’operatore convalida. Il loop si chiude.' },
    ],
    roiEyebrow: 'Ritorno sull’investimento',
    roiPrefix: 'fino al ',
    roiSub:
      'di costo iniziale in meno rispetto a un nuovo sistema di misura. Offset360 modernizza il controllo colore con un finanziamento flessibile, senza investire in una nuova macchina.',
    numberLabels: ['Scarto di avviamento', 'Tempo di avviamento', 'Stabilità colore in tiratura', 'Fogli tracciabili'],
    deployEyebrow: 'Come lo implementiamo',
    deployTitle: 'Un rollout guidato, non una semplice consegna.',
    process: [
      {
        title: 'Connettere & collaborare',
        body: 'Gli esperti colore X-Rite e Rutherford mappano i suoi obiettivi di produzione e le vere sfide colore, insieme.',
      },
      {
        title: 'Valutare & configurare',
        body: 'La dotazione attuale viene valutata per la compatibilità, si progetta la configurazione ideale e si fissano obiettivi di prestazione misurabili.',
      },
      {
        title: 'Proof of concept & supporto',
        body: 'Installazione, formazione dei team e validazione dei risultati. Obiettivi non raggiunti? Può fermarsi. Audit annuali mantengono le prestazioni.',
      },
    ],
    includedEyebrow: 'Cosa è incluso',
    includedTitle: 'Tutto per far girare il closed-loop.',
    included: [
      'Sistema di scansione IntelliTrax2',
      'Software di controllo di processo MeasureColor',
      'Tecnologia closed-loop Rutherford ColorLoop',
      'Supporto di un consulente colore esperto',
      'Audit di prestazione annuale, incluso',
      'Installazione professionale & formazione',
    ],
    reassurePre: 'Aperto e flessibile fin dalla progettazione. Offset360 funziona con ',
    reassureStrong: 'qualsiasi marca di macchina e qualsiasi workflow',
    reassurePost: ', senza vincoli di fornitore, senza sostituire tutto.',
    faqEyebrow: 'FAQ Offset360',
    faqTitle: 'Offset360, in chiaro.',
    ctaEyebrow: 'Prossimo passo',
    ctaTitle: 'Basta perdere denaro in avviamento.',
    ctaBody:
      'Ogni avviamento non controllato costa fogli, inchiostro e tempo macchina. Verifichi gratuitamente l’idoneità della sua macchina: qualche foto, due minuti, risposta entro un giorno lavorativo.',
    ctaPrimary: 'Verifica gratuita di idoneità',
    ctaSecondary: 'Scopri di più su X-Rite',
    breadcrumbHome: 'Home',
    photoAlts: {
      problem: 'Operatore che controlla un foglio stampato al pulpito, scanner IntelliTrax2 in primo piano',
    },
    colorloop: {
      metaTitle: 'ColorLoop | Controllo colore closed-loop per offset foglio',
      heroLede: 'Il software Rutherford che chiude il loop sulla macchina che già possiede. Misurare, confrontare, correggere, automaticamente.',
      ctaSecondary: 'Scopri ColorLoop',
    },
  },

  es: {
    metaTitle: 'Offset360 | Color closed-loop para offset pliego',
    metaDescription:
      'Offset360 es el bundle closed-loop X-Rite + Rutherford para offset pliego: lectura IntelliTrax2, informes MeasureColor y control closed-loop Rutherford ColorLoop en la prensa.',
    heroLede: 'El bundle closed-loop para offset pliego. Medir, comparar, corregir, sin salir de la consola.',
    watchFilm: 'Ver el vídeo',
    talkToExpert: 'Hable con un experto',
    videoTitle: 'Offset360, color closed-loop para offset pliego',
    problemEyebrow: 'El verdadero cuello de botella',
    problemTitleMain: 'A menudo el problema no es la prensa.',
    problemTitleEm: 'Es el sistema de lectura delante de ella.',
    problemBody:
      'Los instrumentos de medición OEM obsoletos o cerrados dejan el color inconsistente, desperdician material y alargan cada puesta a punto. Offset360 sustituye el tanteo por un sistema de lectura conectado a pie de máquina, sin comprar una prensa nueva.',
    ideaEyebrow: 'La idea',
    ideaTitle: 'Tres piezas. Un solo loop.',
    ideaLede:
      'Dos productos X-Rite de referencia y un software Rutherford, reunidos en un único workflow, más el acompañamiento experto para mantenerlo al máximo rendimiento.',
    learnMore: 'Más información',
    bundle: [
      {
        role: 'Lectura junto a la prensa',
        description:
          'El primer sistema de escaneado automatizado de sobremesa. Lee una barra de control completa en menos de diez segundos, barras de hasta 2 mm, sin contacto.',
        imageAlt: 'Escáner IntelliTrax2',
      },
      {
        role: 'Control de proceso y reporting',
        description:
          'Una plataforma para offset, flexo y digital. ΔE en tiempo real, guía de densidad ChromaTrack, informes listos para auditoría.',
        imageAlt: 'Operario con MeasureColor en la consola de prensa',
      },
      {
        role: 'Preajuste closed-loop',
        description:
          'Convierte las mediciones en correcciones de llaves de tinta y las envía a la consola. El loop se cierra, automáticamente.',
        imageAlt: 'Rutherford ColorLoop en un iMac',
      },
    ],
    features: [
      {
        eyebrow: 'Lectura',
        title: 'IntelliTrax2 lee el pliego, no el ojo del operario.',
        body:
          'Un espectrofotómetro automatizado de sobremesa que lee la tira de control completa en todo el pliego en segundos. La óptica sin contacto evita manchas y arañazos, un sensor de anticipación alinea la barra automáticamente y cada zona se captura en M0, M1 o M3 en una sola pasada.',
        chips: ['Escaneo < 10 s', 'Barras desde 2 mm', 'Geometría 45°/0°', 'M0 / M1 / M3', 'Inter-instrumento 0,3 ΔE medio', 'Sin contacto'],
        imageAlt: 'IntelliTrax2 leyendo un pliego impreso',
      },
      {
        eyebrow: 'Control de proceso',
        title: 'MeasureColor convierte las mediciones en decisiones.',
        body:
          'Una plataforma cliente-servidor que unifica offset, flexo y digital. ChromaTrack calcula la corrección de densidad óptima y el ΔE esperado antes de que el operario toque una llave. Los trabajos se configuran en menos de 30 segundos y los datos de calidad alimentan informes personalizables y listos para auditoría: sus datos, en su servidor.',
        chips: ['Trabajo listo < 30 s', 'ΔE / densidad en tiempo real', 'Guía ChromaTrack', 'Exportación PQX · CXF · CGATS', 'Offset · flexo · digital'],
        imageAlt: 'Bundle Offset360 en una sala de prensa Rutherford',
      },
      {
        eyebrow: 'Closed-loop',
        title: 'Rutherford ColorLoop cierra el loop en la consola.',
        body:
          'Los preajustes CIP3 / CIP4 se cargan antes de que arranque la prensa. Mientras IntelliTrax2 y MeasureColor leen y comparan, ColorLoop convierte las desviaciones en correcciones de llaves de tinta y las envía directamente a la consola. El operario valida y la prensa mantiene el color durante toda la tirada, en las principales marcas de prensa.',
        chips: ['Preajuste CIP3 / CIP4', 'Corrección automática de llaves de tinta', 'Heidelberg · Komori · KBA · Manroland', 'Independiente de la prensa'],
        imageAlt: 'Interfaz Rutherford ColorLoop en acción',
      },
    ],
    stepsEyebrow: 'Cómo funciona',
    stepsTitle: 'El loop Offset360.',
    steps: [
      { title: 'Preajuste', body: 'Los preajustes CIP3 / CIP4 de llaves de tinta se cargan automáticamente. Sin introducción manual.' },
      { title: 'Lectura', body: 'IntelliTrax2 lee la barra de control en todo el pliego en segundos.' },
      { title: 'Comparación', body: 'MeasureColor calcula el ΔE frente a la referencia de la marca y señala las zonas fuera de tolerancia.' },
      { title: 'Corrección', body: 'ColorLoop envía las correcciones a la consola. El operario valida. El loop se cierra.' },
    ],
    roiEyebrow: 'Retorno de la inversión',
    roiPrefix: 'hasta un ',
    roiSub:
      'menos de coste inicial que un nuevo sistema de medición. Offset360 moderniza el control del color con financiación flexible, sin invertir en una prensa nueva.',
    numberLabels: ['Desperdicio de puesta a punto', 'Tiempo de puesta a punto', 'Estabilidad del color en tirada', 'Pliegos trazables'],
    deployEyebrow: 'Cómo lo desplegamos',
    deployTitle: 'Un despliegue acompañado, no una simple entrega.',
    process: [
      {
        title: 'Conectar y colaborar',
        body: 'Los expertos en color de X-Rite y Rutherford trazan juntos sus objetivos de producción y sus verdaderos retos de color.',
      },
      {
        title: 'Evaluar y configurar',
        body: 'Se evalúa la compatibilidad de su instalación actual, se diseña la configuración ideal y se fijan objetivos de rendimiento medibles.',
      },
      {
        title: 'Prueba de concepto y soporte',
        body: 'Instalación, formación de los equipos y validación de resultados. ¿Objetivos no alcanzados? Puede parar. Auditorías anuales mantienen el rendimiento.',
      },
    ],
    includedEyebrow: 'Qué incluye',
    includedTitle: 'Todo lo necesario para cerrar el loop.',
    included: [
      'Sistema de escaneado IntelliTrax2',
      'Software de control de proceso MeasureColor',
      'Tecnología closed-loop Rutherford ColorLoop',
      'Acompañamiento de un consultor de color experto',
      'Auditoría de rendimiento anual, incluida',
      'Instalación profesional y formación',
    ],
    reassurePre: 'Abierto y flexible por diseño. Offset360 funciona con ',
    reassureStrong: 'cualquier marca de prensa y cualquier workflow',
    reassurePost: ', sin dependencia del proveedor, sin sustituirlo todo.',
    faqEyebrow: 'FAQ Offset360',
    faqTitle: 'Offset360, sus dudas resueltas.',
    ctaEyebrow: 'Siguiente paso',
    ctaTitle: 'Deje de perder dinero en la puesta a punto.',
    ctaBody:
      'Cada puesta a punto sin control cuesta pliegos, tinta y tiempo de máquina. Compruebe gratis si su prensa es apta: unas fotos, dos minutos, respuesta en un día laborable.',
    ctaPrimary: 'Compruebe gratis si su prensa es apta',
    ctaSecondary: 'Más información en X-Rite',
    breadcrumbHome: 'Inicio',
    photoAlts: {
      problem: 'Operario comprobando un pliego impreso en la consola, escáner IntelliTrax2 en primer plano',
    },
    colorloop: {
      metaTitle: 'ColorLoop | Control del color closed-loop para offset pliego',
      heroLede: 'El software de Rutherford que cierra el loop en su prensa. Medir, comparar, corregir, automáticamente.',
      ctaSecondary: 'Descubrir ColorLoop',
    },
  },

  pt: {
    metaTitle: 'Offset360 | Cor closed-loop para offset de folha',
    metaDescription:
      'O Offset360 é o bundle closed-loop X-Rite + Rutherford para offset de folha: leitura IntelliTrax2, relatórios MeasureColor e controlo closed-loop Rutherford ColorLoop na máquina.',
    heroLede: 'O bundle closed-loop para offset de folha. Medir, comparar, corrigir, sem sair da consola.',
    watchFilm: 'Ver o vídeo',
    talkToExpert: 'Fale com um especialista',
    videoTitle: 'Offset360, cor closed-loop para offset de folha',
    problemEyebrow: 'O verdadeiro ponto de estrangulamento',
    problemTitleMain: 'Muitas vezes o problema não é a máquina.',
    problemTitleEm: 'É o sistema de leitura à sua frente.',
    problemBody:
      'Instrumentos de medição OEM obsoletos ou fechados deixam a cor inconsistente, desperdiçam material e prolongam cada acerto. O Offset360 substitui a tentativa e erro por um sistema de leitura ligado junto à máquina, sem comprar uma máquina nova.',
    ideaEyebrow: 'A ideia',
    ideaTitle: 'Três peças. Um loop.',
    ideaLede:
      'Dois produtos X-Rite de referência e um software Rutherford, reunidos num único workflow, mais o acompanhamento especializado para o manter a render.',
    learnMore: 'Saber mais',
    bundle: [
      {
        role: 'Leitura junto à máquina',
        description:
          'O primeiro sistema de leitura automatizado de bancada. Lê uma barra de controlo completa em menos de dez segundos, barras até 2 mm, sem contacto.',
        imageAlt: 'Scanner IntelliTrax2',
      },
      {
        role: 'Controlo de processo & relatórios',
        description:
          'Uma plataforma para offset, flexo e digital. ΔE em tempo real, orientação de densidade ChromaTrack, relatórios prontos para auditoria.',
        imageAlt: 'Operador com o MeasureColor na consola da máquina',
      },
      {
        role: 'Pré-ajuste closed-loop',
        description:
          'Converte as medições em correções das chaves de tinta e envia-as para a consola. O loop fecha-se, automaticamente.',
        imageAlt: 'Rutherford ColorLoop num iMac',
      },
    ],
    features: [
      {
        eyebrow: 'Leitura',
        title: 'O IntelliTrax2 lê a folha, não o olho do operador.',
        body:
          'Um espectrofotómetro automatizado de bancada que lê a barra de controlo completa em toda a folha em segundos. A ótica sem contacto evita borrões e riscos, um sensor de antecipação alinha a barra automaticamente e cada zona é capturada em M0, M1 ou M3 numa única passagem.',
        chips: ['Leitura < 10 s', 'Barras desde 2 mm', 'Geometria 45°/0°', 'M0 / M1 / M3', 'Inter-instrumentos 0,3 ΔE méd.', 'Sem contacto'],
        imageAlt: 'IntelliTrax2 a ler uma folha impressa',
      },
      {
        eyebrow: 'Controlo de processo',
        title: 'O MeasureColor transforma medições em decisões.',
        body:
          'Uma plataforma cliente-servidor que unifica offset, flexo e digital. O ChromaTrack calcula a correção de densidade ideal e o ΔE esperado antes de o operador tocar numa chave. Os trabalhos configuram-se em menos de 30 segundos e os dados de qualidade alimentam relatórios personalizáveis e prontos para auditoria, os seus dados, no seu servidor.',
        chips: ['Trabalho pronto < 30 s', 'ΔE / densidade em tempo real', 'Orientação ChromaTrack', 'Exportação PQX · CXF · CGATS', 'Offset · flexo · digital'],
        imageAlt: 'Bundle Offset360 numa gráfica Rutherford',
      },
      {
        eyebrow: 'Closed-loop',
        title: 'O Rutherford ColorLoop fecha o loop na consola.',
        body:
          'Os pré-ajustes CIP3 / CIP4 carregam antes de a máquina arrancar. Enquanto o IntelliTrax2 e o MeasureColor leem e comparam, o ColorLoop converte os desvios em correções das chaves de tinta e envia-as diretamente para a consola. O operador valida e a máquina mantém a cor durante toda a tiragem, em todas as grandes marcas de máquinas.',
        chips: ['Pré-ajuste CIP3 / CIP4', 'Correção automática das chaves de tinta', 'Heidelberg · Komori · KBA · Manroland', 'Independente da máquina'],
        imageAlt: 'Interface Rutherford ColorLoop em ação',
      },
    ],
    stepsEyebrow: 'Como funciona',
    stepsTitle: 'O loop Offset360.',
    steps: [
      { title: 'Pré-ajuste', body: 'Os pré-ajustes CIP3 / CIP4 das chaves de tinta carregam automaticamente. Sem introdução manual.' },
      { title: 'Leitura', body: 'O IntelliTrax2 lê a barra de cores em toda a folha em segundos.' },
      { title: 'Comparação', body: 'O MeasureColor calcula o ΔE face à referência da marca e sinaliza as zonas fora de tolerância.' },
      { title: 'Correção', body: 'O ColorLoop envia as correções para a consola. O operador valida. O loop fecha-se.' },
    ],
    roiEyebrow: 'Retorno do investimento',
    roiPrefix: 'até ',
    roiSub:
      'menos de custo inicial do que um novo sistema de medição. O Offset360 moderniza o controlo de cor com financiamento flexível, sem investir numa máquina nova.',
    numberLabels: ['Maculatura de acerto', 'Tempo de acerto', 'Estabilidade de cor na tiragem', 'Folhas rastreáveis'],
    deployEyebrow: 'Como o implementamos',
    deployTitle: 'Uma implementação acompanhada, não uma simples entrega.',
    process: [
      {
        title: 'Ligar & colaborar',
        body: 'Os especialistas de cor da X-Rite e a Rutherford mapeiam consigo os seus objetivos de produção e os verdadeiros desafios de cor.',
      },
      {
        title: 'Avaliar & configurar',
        body: 'A sua instalação atual é avaliada quanto à compatibilidade, desenha-se a configuração ideal e definem-se objetivos de desempenho mensuráveis.',
      },
      {
        title: 'Prova de conceito & suporte',
        body: 'Instalação, formação das equipas e validação de resultados. Objetivos não atingidos? Pode parar. Auditorias anuais mantêm o desempenho.',
      },
    ],
    includedEyebrow: 'O que está incluído',
    includedTitle: 'Tudo para pôr o closed-loop a funcionar.',
    included: [
      'Sistema de leitura IntelliTrax2',
      'Software de controlo de processo MeasureColor',
      'Tecnologia closed-loop Rutherford ColorLoop',
      'Acompanhamento por um consultor de cor especializado',
      'Auditoria de desempenho anual, incluída',
      'Instalação profissional & formação',
    ],
    reassurePre: 'Aberto e flexível por conceção. O Offset360 funciona com ',
    reassureStrong: 'qualquer marca de máquina e qualquer workflow',
    reassurePost: ', sem dependência de fornecedor, sem substituir tudo.',
    faqEyebrow: 'FAQ Offset360',
    faqTitle: 'Offset360, perguntas e respostas.',
    ctaEyebrow: 'Próximo passo',
    ctaTitle: 'Pare de perder dinheiro no acerto.',
    ctaBody:
      'Cada acerto sem controlo custa folhas, tinta e tempo de máquina. Verifique gratuitamente a elegibilidade da sua máquina: algumas fotos, dois minutos, resposta num dia útil.',
    ctaPrimary: 'Teste gratuitamente a sua elegibilidade',
    ctaSecondary: 'Saber mais na X-Rite',
    breadcrumbHome: 'Início',
    photoAlts: {
      problem: 'Operador a verificar uma folha impressa na consola, scanner IntelliTrax2 em primeiro plano',
    },
    colorloop: {
      metaTitle: 'ColorLoop | Controlo de cor closed-loop para offset de folha',
      heroLede: 'O software da Rutherford que fecha o loop na sua máquina. Medir, comparar, corrigir, automaticamente.',
      ctaSecondary: 'Descobrir o ColorLoop',
    },
  },
};
