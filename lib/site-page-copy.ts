// Alternate metadata is only exposed on pages that have both translations.
const translations: Record<string, { zh: [string,string]; th: [string,string] }> = {
  '/': {
    zh:['Rutherford.fr | 胶印色彩闭环控制','了解 ColorLoop 如何通过墨键预设和测量后的自动修正，一路跟踪印刷色彩。'],
    th:['Rutherford.fr | การควบคุมสีออฟเซตแบบวงปิด','ดูวิธีตั้งค่าสกรูหมึกล่วงหน้าและปรับสีหลังการวัดด้วย ColorLoop สำหรับโรงพิมพ์ออฟเซต'],
  },
  '/roi': {
    zh:['投资回报测算 | Rutherford.fr','根据印刷机数量、工单、调机时间和废张量，估算色彩闭环控制的投资回报。'],
    th:['คำนวณผลตอบแทน | Rutherford.fr','ประมาณผลตอบแทนจากการควบคุมสีแบบวงปิดโดยใช้ข้อมูลงาน เวลาเตรียมเครื่อง และกระดาษเสียของคุณ'],
  },
  '/support': {
    zh:['技术支持 | Rutherford.fr','查看技术支持选项、常见问题及联系技术团队的方法。'],
    th:['ความช่วยเหลือ | Rutherford.fr','ดูคำถามที่พบบ่อยและติดต่อทีมสนับสนุนด้านเทคนิคของ Rutherford'],
  },
  '/contact': {
    zh:['联系我们 | Rutherford.fr','向 Rutherford 团队咨询印刷车间、生产需求或产品演示。'],
    th:['ติดต่อเรา | Rutherford.fr','สอบถามทีม Rutherford เกี่ยวกับโรงพิมพ์ ความต้องการในการผลิต หรือการนัดสาธิต'],
  },
  '/console-validation': {
    zh:['检查控制台兼容性 | Rutherford.fr','提供印刷机和控制台的信息，了解现有设备能否使用 ColorLoop 色彩闭环控制。'],
    th:['ตรวจสอบคอนโซล | Rutherford.fr','ส่งข้อมูลเครื่องพิมพ์และคอนโซลเพื่อประเมินการใช้งานร่วมกับ ColorLoop'],
  },
  '/blog': {
    zh:['印刷技术博客 | Rutherford.fr','浏览胶印、色彩管理和生产技术文章的中文摘要。'],
    th:['บทความเรื่องการพิมพ์ | Rutherford.fr','อ่านบทสรุปภาษาไทยเกี่ยวกับการพิมพ์ออฟเซต การจัดการสี และเทคโนโลยีการผลิต'],
  },
  '/glossary': {
    zh:['胶印色彩管理术语表 | Rutherford.fr','查阅调机、色差、墨键和色彩闭环控制等术语的定义。'],
    th:['อภิธานศัพท์การจัดการสี | Rutherford.fr','ค้นหาความหมายของคำศัพท์เรื่องการตั้งเครื่อง ความต่างของสี สกรูหมึก และการควบคุมสีแบบวงปิด'],
  },
};
export function pageCopy(path: string) {
  return translations[path.startsWith('/console-validation/') ? '/console-validation' : path];
}
