type Language = 'zh' | 'th';
type PressInfo = { name: string; consoles: string; presses: string };

export function pressLabels(locale: Language, brand: PressInfo) {
  const zh = locale === 'zh';
  return {
    consoles: brand.consoles.replace(/ (?:press consoles|print control consoles|press controls)$/, ''),
    presses: brand.presses.replace(/ series$/, zh ? ' 系列' : '').replace('Goss web offset presses', zh ? 'Goss 卷筒纸胶印机' : 'เครื่องออฟเซตป้อนม้วน Goss'),
  };
}

export function validationFaq(locale: Language, brand?: PressInfo) {
  if (brand) {
    const { name } = brand;
    const { consoles, presses } = pressLabels(locale, brand);
    return locale === 'zh' ? [
      { q: `我的 ${name} 印刷机能使用 Rutherford 闭环色彩控制系统吗？`, a: `${presses} 的 ${consoles} 控制台可通过墨键接口连接 Rutherford ColorLoop。我们会在一个工作日内免费核实您的具体型号和代际是否兼容。` },
      { q: `需要更换 ${name} 控制台吗？`, a: '无需更换。Rutherford ColorLoop 连接现有控制台并向其发送墨键调整值。原来的印刷机、控制台和操作团队都可以保留。' },
      { q: `如何检查 ${name} 控制台的兼容性？`, a: '填写表单，按提示上传控制台等设备的照片。Rutherford 会在一个工作日内回复。检查免费，无需承诺购买。' },
    ] : [
      { q: `เครื่องพิมพ์ ${name} ของฉันใช้ระบบควบคุมสีแบบวงปิดของ Rutherford ได้ไหม`, a: `แผงควบคุม ${consoles} ของ ${presses} เชื่อมต่อกับ Rutherford ColorLoop ผ่านอินเทอร์เฟซคีย์หมึกได้ เราจะตรวจสอบรุ่นและเจเนอเรชันของคุณให้ฟรีภายในหนึ่งวันทำการ` },
      { q: `ต้องเปลี่ยนแผงควบคุม ${name} หรือไม่`, a: 'ไม่ต้องเปลี่ยน Rutherford ColorLoop เชื่อมต่อและส่งค่าปรับคีย์หมึกไปยังแผงควบคุมเดิม คุณยังใช้เครื่องพิมพ์ แผงควบคุม และทีมงานเดิมได้' },
      { q: `จะตรวจสอบแผงควบคุม ${name} ได้อย่างไร`, a: 'กรอกแบบฟอร์มและแนบภาพแผงควบคุมตามคำแนะนำ Rutherford จะตอบกลับภายในหนึ่งวันทำการ ฟรีและไม่มีข้อผูกมัด' },
    ];
  }
  return locale === 'zh' ? [
    { q: '什么是控制台兼容性检查？', a: '这是 Rutherford 提供的免费服务。您只需发送几张印刷机控制台的照片，我们会在一个工作日内确认您的设备能否使用闭环色彩控制系统，并说明下一步操作。' },
    { q: '检查真的免费吗？', a: '是的。填写表单约需两分钟，不收费，也无需承诺购买。您可以据此了解控制台能否使用闭环色彩控制系统。' },
    { q: '支持哪些品牌的印刷机？', a: 'Rutherford ColorLoop 支持多个品牌的控制台，包括 Heidelberg、Komori、Koenig & Bauer、Manroland、Mitsubishi、Ryobi、Goss 和 Presstek。我们会核实您的具体型号和代际是否兼容。' },
    { q: '提交表单后会怎样？', a: '我们会查看照片，并在一个工作日内回复。我们会确认能否在现有测量设备上使用 Rutherford ColorLoop，或是否需要安装完整的测量和闭环控制系统。' },
  ] : [
    { q: 'การตรวจสอบแผงควบคุมคืออะไร', a: 'บริการฟรีเพื่อตรวจสอบว่าเครื่องพิมพ์ใช้ระบบควบคุมสีแบบวงปิดของ Rutherford ได้หรือไม่ ส่งภาพแผงควบคุมมาให้เรา แล้วเราจะแจ้งผลและขั้นตอนถัดไปภายในหนึ่งวันทำการ' },
    { q: 'การตรวจสอบฟรีจริงไหม', a: 'ฟรีจริง ใช้เวลาประมาณสองนาทีและไม่มีข้อผูกมัด คุณจะทราบว่าแผงควบคุมรองรับระบบควบคุมสีแบบวงปิดหรือไม่' },
    { q: 'รองรับเครื่องพิมพ์ยี่ห้อใดบ้าง', a: 'Rutherford ColorLoop รองรับแผงควบคุมหลายยี่ห้อ เช่น Heidelberg, Komori, Koenig & Bauer, Manroland, Mitsubishi, Ryobi, Goss และ Presstek เราจะตรวจสอบรุ่นและเจเนอเรชันของเครื่องคุณโดยเฉพาะ' },
    { q: 'หลังส่งแบบฟอร์มแล้วจะเกิดอะไรขึ้น', a: 'ทีมงานจะตรวจภาพและตอบกลับภายในหนึ่งวันทำการว่าเครื่องพิมพ์รองรับ Rutherford ColorLoop ร่วมกับอุปกรณ์วัดสีเดิม หรือต้องติดตั้งระบบวัดสีและควบคุมสีแบบวงปิดครบชุด' },
  ];
}
