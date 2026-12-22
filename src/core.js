"use strict";
import { alertSignature, dedupeAlerts, dedupeByExact, dedupeOpenTasks, employeeKeyOf, monitoredKeyOf, normNoNums, normText, resetKeyOf, taskKeyOf, timeOf } from "./dedupe.js";

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const store=(n)=>{try{const s=window[n];s.setItem("~","1");s.removeItem("~");return s;}
  catch(e){const m={};return{getItem:(k)=>k in m?m[k]:null,
    setItem:(k,v)=>{m[k]=String(v);},removeItem:(k)=>{delete m[k];}};}};
const LS=store("localStorage"),SS=store("sessionStorage"),DF=(l,o)=>new Intl.DateTimeFormat(l,o);
const isObj=(v)=>!!v&&typeof v==="object"&&!Array.isArray(v);
const objArr=(v)=>Array.isArray(v)?v.filter(isObj):[];
const strArr=(v)=>Array.isArray(v)?v.filter(x=>typeof x==="string"):[];
const readJson=(s,k)=>{try{return JSON.parse(s.getItem(k)||"null");}catch(e){try{s.removeItem(k);}catch(x){}return null;}};

const normD=(s)=>String(s==null?"":s)
  .replace(/[٠-٩۰-۹]/g,(c)=>String(c.charCodeAt(0)%16))
  .replace(/[\u200b-\u200f\ufeff]/g,"").trim();
const normU=(s)=>normD(s).toLowerCase();

const STR = {
  ar: {
    title:"منصة منع هدر الطاقة والوقود", brand:"منصة الطاقة والوقود", loginHead:"اعرف وين رايحة مصاريك على الكهرباء والسولار", loginSub:"من ReturnTrue — سجّل الدخول للمتابعة",
    user:"اسم المستخدم", pass:"كلمة السر", login:"تسجيل الدخول", logout:"خروج", menu:"القائمة",
    demo:"بيانات تجريبية",
    wrong:"اسم المستخدم أو كلمة السر غير صحيحة", live:"مباشر", search:"ابحث عن صفحة…",
    home:"الرئيسية", monitoring:"المراقبة", analysis:"التحليل والتقارير", admin:"الإدارة", about:"عن المشروع",
    overview:"نظرة عامة", prices:"أسعار الوقود العالمية", alerts:"التنبيهات", tasks:"مهامي",
    assets:"الأصول", branches:"الفروع", reports:"التقارير والتنزيل", savings:"التوفير والعائد",
    predictions:"التنبؤات", settings:"الإعدادات والصلاحيات", methodology:"المنهجية والتقنيات",
    roleAdmin:"المسؤول", roleManager:"مدير التشغيل", roleTech:"فني الصيانة",
    monthlyCost:"كلفة الطاقة والوقود شهرياً", detectedWaste:"هدر مكتشف شهرياً",
    expectedSaving:"توفير متوقع شهرياً", activeAlerts:"تنبيهات نشطة", jod:"د.أ",
    elecChart:"استهلاك الكهرباء مقابل المتوقع", elecSub:"كيلوواط ساعة يومياً",
    fuelChart:"استهلاك السولار", fuelSub:"لتر يومياً",
    actual:"الفعلي", expected:"المتوقع",
    activeFacs:"المنشآت المفعّلة", monStatus:"حالة المراقبة",
    pricesTitle:"مراقبة مباشرة لأسعار الوقود العالمية",
    pricesSub:"أسعار حقيقية، تتحدث كل دقيقة.",
    source:"المصدر", updated:"آخر تحديث", refresh:"تحديث الآن",
    priceError:"تعذر جلب الأسعار. حاول بعد قليل.",
    priceLoading:"جارٍ جلب الأسعار الحقيقية…",
    impact:"الأثر على كلفة السولار شهرياً",
    brent:"خام برنت", wti:"الخام الأمريكي WTI", heatingOil:"زيت التدفئة / سولار",
    rbob:"بنزين RBOB", natGas:"الغاز الطبيعي",
    severity:"الخطورة", urgent:"عاجل", medium:"متوسط", low:"منخفض",
    alertCol:"التنبيه", assetCol:"الأصل", costCol:"كلفة تقديرية", statusCol:"الحالة", ownerCol:"المسؤول",
    open:"مفتوح", assigned:"مُسند", resolved:"تم الحل", all:"الكل",
    cause:"السبب المحتمل", action:"الإجراء المقترح", assignTo:"تعيين مسؤول", chooseEmployee:"اختر الموظف", resolve:"إغلاق التنبيه",
    tanks:"خزانات السولار", generators:"المولدات", fleet:"الأسطول",
    level:"المستوى", runOut:"النفاد المتوقع", hours:"ساعات التشغيل", nextService:"الصيانة القادمة",
    ready:"جاهز", serviceDue:"صيانة قريبة", consumption:"الاستهلاك", highCons:"استهلاك مرتفع", normalCons:"ضمن الطبيعي",
    branchRank:"ترتيب الفروع حسب الهدر", wastePerM2:"هدر لكل م²",
    branchMap:"خريطة الفروع", branchMapSub:"لون الدبوس حسب الهدر",
    wasteHigh:"هدر مرتفع", wasteMed:"هدر متوسط", wasteLow:"هدر منخفض",
    reportsTitle:"التقارير والتنزيل", period:"الفترة", d7:"آخر 7 أيام", d30:"آخر 30 يوماً", d90:"آخر 90 يوماً",
    dlPdf:"تنزيل تقرير PDF", dlPdfSub:"ملخص رسمي جاهز للإدارة",
    dlXls:"تنزيل Excel", dlXlsSub:"بيانات الاستهلاك والتنبيهات",
    importTitle:"استيراد بيانات الاستهلاك", importSub:"الصق CSV أو ارفع ملفاً.",
    importBtn:"استيراد", template:"تنزيل قالب CSV", imported:"تم استيراد {n} صفاً وتحديث الرسوم",
    importErr:"تعذر قراءة البيانات.",
    recs:"توصيات التوفير", addToPlan:"أضف للخطة", inPlan:"بالخطة ✓", planTotal:"إجمالي توفير الخطة شهرياً",
    roi:"حاسبة العائد", bill:"فاتورة الكهرباء الشهرية (د.أ)", diesel:"استهلاك السولار الشهري (لتر)",
    fleetSize:"عدد المركبات", implCost:"كلفة التنفيذ (د.أ)",
    estWaste:"الهدر التقديري شهرياً", payback:"فترة الاسترداد", months:"شهراً",
    netAnnual:"التوفير السنوي الصافي", threeYear:"التوفير التراكمي خلال 3 سنوات",
    predTank:"نفاد خزان السولار الرئيسي", predPeak:"ذروة الكهرباء القادمة", predGen:"صيانة المولد",
    confidence:"درجة الثقة", basedOn:"حسب نمط الاستهلاك",
    users:"المستخدمون والصلاحيات", audit:"سجل التدقيق", integrations:"التكاملات",
    notif:"إعدادات الإشعارات", whatsapp:"تنبيهات واتساب", email:"تنبيهات إيميل",
    connected:"متصل", demoConn:"تجريبي", lastSync:"آخر مزامنة",
    smartMeters:"عدادات ذكية", tankSensors:"حساسات خزانات", gps:"تتبع مركبات GPS", accounting:"نظام المحاسبة",
    method:"منهجية ReturnTrue", tech:"تقنيات النسخة الإنتاجية", contact:"تواصل معنا",
    methodP:"ندرس العملية ونحدد أين يضيع المال ثم نبني الحل.",
    problem:"المشكلة", solution:"الحل", built:"ما بنيناه",
    problemP:"فواتير مرتفعة دون معرفة مصدر الهدر.",
    solutionP:"مراقبة موحدة وتنبيهات وخطة توفير.",
    builtP:"لوحة تشغيل وتنبيهات وتقارير وأسعار وقود حية.",
    noTasks:"لا مهام مفتوحة حالياً",
    facility:"المنشأة", factory:"مصنع", hotel:"فندق", hospital:"مستشفى", mall:"مول",
    facs:"المنشآت", addFac:"إضافة منشأة", facName:"اسم المنشأة", useFac:"تفعيل", facType:"نوع المنشأة", facTypePh:"مثال: مصنع / فندق / مستشفى / مول", facSub:"المفعّلة تظهر مجمعة في النظرة العامة والتقارير.", mon:"المعلومات المراقبة", viewMon:"عرض / مراقبة", monItem:"المعلومة", unit:"الوحدة", curVal:"القيمة الحالية", thresh:"حد التنبيه (اختياري)", addItem:"إضافة معلومة", inactiveFac:"غير مفعّلة", deactFac:"إلغاء التفعيل", lastFac:"لازم تضل منشأة واحدة مفعّلة على الأقل", noAlerts:"لا تنبيهات مسندة إليك حالياً", noMon:"لا معلومات مراقبة بعد", monBy:"يضيفها المسؤول أو مدير المنشأة",
    saved:"تم الحفظ", alertResolved:"تم إغلاق التنبيه", alertAssigned:"تم تعيين المسؤول", taskAlreadyAssigned:"المهمة مسندة أصلاً لهذا الموظف", duplicateExists:"موجود أصلاً — ما انعملت نسخة ثانية", duplicateReading:"هاي القراءة مسجلة أصلاً — ما انعملت نسخة ثانية", taskTransferred:"نُقلت المهمة إلى الموظف الجديد",
    footerDemo:"البيانات التشغيلية تجريبية. أسعار الوقود حقيقية.",
    employees:"الموظفون", assign:"إسناد المهام", empPageSub:"الموظفون وطبيعتهم وصلاحياتهم",
    addEmployee:"إضافة موظف", empName:"اسم الموظف", empType:"طبيعة الموظف", specialty:"التخصص (اختياري)",
    branch:"الفرع", phone:"رقم الهاتف (اختياري)", empList:"قائمة الموظفين",
    typeMaintenance:"فني صيانة", typeElectrician:"كهربائي", typeDiesel:"فني سولار ومولدات",
    typeFleet:"مسؤول أسطول", typeSupervisor:"مشرف فرع", typeOther:"أخرى",
    openTasks:"مهام قيد التنفيذ", doneTasks:"مهام منتهية", deleteEmp:"حذف",
    empAdded:"تمت إضافة الموظف", empDeleted:"تم حذف الموظف", empNameRequired:"اكتب اسم الموظف أولاً",
    createTask:"إسناد مهمة جديدة", taskTitle:"عنوان المهمة", taskDesc:"وصف المهمة (اختياري)",
    assignee:"إسناد المهمة إلى الموظف", priority:"أولوية المهمة", dueDate:"تاريخ تسليم المهمة",
    related:"الأصل المرتبط (اختياري)", relatedNone:"بدون ارتباط", pickAlert:"اختيار تنبيه (اختياري)", noAlert:"بدون تنبيه", noOpenAlerts:"ما في تنبيهات مفتوحة حالياً", alertDetail:"تفاصيل التنبيه",
    assignTask:"إسناد المهمة", taskAssigned:"تم إسناد المهمة", taskTitleRequired:"اكتب عنوان المهمة أولاً",
    noEmployees:"لا موظفون بعد",
    tasksList:"كل المهام", inProgress:"قيد التنفيذ", doneStatus:"تم الانتهاء",
    due:"تاريخ التسليم", noDue:"بدون تاريخ", unassigned:"غير مسند",
    completeBox:"إتمام المهمة", completionComment:"تعليق إضافي (اختياري)",
    confirmDone:"تأكيد الإتمام", taskDoneToast:"تم تسجيل إتمام المهمة", doneNoteRequired:"اكتب «تم الانتهاء» لتأكيد الإتمام",
    completedBy:"أتمّها", completedAt:"وقت الإتمام", reopen:"إعادة فتح", taskReopened:"تمت إعادة فتح المهمة",
    myOpenTasks:"مهامي قيد التنفيذ", myDoneTasks:"مهامي المنتهية", noDoneTasks:"لا مهام منتهية بعد",
    linkedAlert:"تنبيه مرتبط", viewTask:"عرض المهمة", taskCol:"المهمة",
    empUsername:"اسم مستخدم الموظف", empPassword:"كلمة سر الموظف",
    usernameCol:"اسم المستخدم", passwordCol:"كلمة السر",
    permissions:"صلاحيات الصفحات", permHint:"حسب الطبيعة — يمكن تعديلها",
    loginActive:"الدخول مفعّل", loginInactive:"الدخول موقوف",
    deactivate:"إيقاف الدخول", activate:"تفعيل الدخول", editEmp:"تعديل",
    saveEmp:"حفظ التعديلات", cancelEdit:"إلغاء التعديل", showPass:"إظهار", hidePass:"إخفاء",
    usernameTaken:"اسم المستخدم مستخدم — اختر غيره",
    credRequired:"اكتب اسم المستخدم وكلمة السر للموظف", passKeep:"اتركها فارغة للإبقاء على الحالية",
    deactivatedLogin:"دخولك موقوف — راجع المدير",
    empUpdated:"تم حفظ تعديلات الموظف", statusActive:"مفعّل", statusInactive:"موقوف",
    repTitle:"تقرير منع هدر الطاقة والوقود", repInfo:"معلومات التقرير", issued:"تاريخ الإصدار",
    kpis:"المؤشرات", topAlerts:"أهم التنبيهات", assetsSum:"ملخص الأصول",
    demoFoot:"بيانات تجريبية — للعرض فقط", typeCol:"النوع", detailsCol:"التفاصيل",
    valueCol:"القيمة", unitCol:"الوحدة", alertUnit:"تنبيه", daysWord:"أيام",
    vsPrev:"مقارنة بالفترة السابقة", today:"اليوم", pickDate:"اختر تاريخ التسليم", clearDate:"مسح", notifs:"إشعاراتك", myAssigned:"مهام مسندة إليك", yourAlerts:"تنبيهاتك",
    sensors:"تتبع الحساسات والعدادات", devTotal:"إجمالي الأجهزة", devOnline:"متصل", devInter:"متقطع", devOffline:"منقطع", devLowBat:"بطارية منخفضة",
    deviceCol:"الجهاز", serial:"الرقم التسلسلي", devType:"نوع الجهاز", locCol:"المنشأة / الفرع", lastReading:"آخر قراءة", lastContact:"آخر اتصال", battery:"البطارية", signal:"قوة الإشارة",
    searchDevice:"ابحث باسم الجهاز أو رقمه…", allStatus:"كل الحالات", allTypes:"كل الأنواع", noDevices:"لا أجهزة مطابقة للفلاتر",
    devMeter:"عداد كهرباء ذكي", devTank:"حساس مستوى خزان", devTemp:"حساس حرارة", devDiesel:"عداد سولار", devGps:"تتبع مركبة (GPS)",
    maintNote:"ملاحظة صيانة", recentReadings:"آخر القراءات", assignMaint:"إسناد مهمة صيانة", wired:"موصول بالكهرباء",
    agoNow:"الآن", agoMin:"قبل {n} دقيقة", agoHour:"قبل {n} ساعة", agoDay:"قبل {n} يوم",
    addDevice:"إضافة جهاز", devName:"اسم الجهاز", devNamePh:"مثال: حساس مستوى خزان 3",
    serialPh:"اختياري — بيتولد تلقائياً إذا تركته فاضي", initStatus:"الحالة الابتدائية",
    devNameRequired:"اكتب اسم الجهاز أولاً", serialTaken:"الرقم التسلسلي مستخدم — اختر غيره",
    devAdded:"تمت إضافة الجهاز", devDeleted:"تم حذف الجهاز", cancelBtn:"إلغاء", branchCol:"الفرع",
    demoEnter:"دخول تجريبي", demoEnterSub:"ادخل النظام مباشرة بدون كتابة أي بيانات",
    tagline:"نظام أردني بيكشف الهدر قبل ما يوصل للفاتورة",
    savingThisMonth:"التوفير هذا الشهر", savingYtd:"التوفير من بداية السنة", ytdMonths:"11 شهراً",
    wasteGap:"هدر فوق المتوقع", patPeak:"ذروة", patNormal:"عادي", patLow:"منخفض",
    elecNow:"استهلاك الكهرباء الآن", tankNow:"مستوى خزان السولار الرئيسي",
    scenario:"شغّل سيناريو", scenarioStop:"إيقاف السيناريو",
    sc1:"تنبيه جديد: انخفاض غير مبرر في خزان السولار الرئيسي",
    sc2:"تم إسناد التنبيه إلى أبو محمد (فني مولدات)",
    sc3:"أبو محمد أتمّ المهمة: تم الانتهاء",
    sc4:"التوفير زاد بعد إغلاق التنبيه",
    tourNext:"التالي", tourSkip:"تخطي", tourDone:"ابدأ", replayTour:"إعادة الجولة التعريفية",
    tour1t:"هون التنبيهات", tour1p:"كل هدر مكتشف بيوصلك كتنبيه بكلفته والمسؤول عنه، وجرس الإشعارات بيعدّها.",
    tour2t:"هون التوفير", tour2p:"الرقم الكبير هو التوفير المحقق هذا الشهر، وتحته المؤشرات والرسوم الحية.",
    tour3t:"هون التقارير", tour3p:"من التقارير والتنزيل بتطلع تقرير PDF رسمي وملف Excel جاهزين للإدارة.",
    newAlertToast:"تنبيه جديد: ذروة كهرباء مفاجئة في مصنع الوفاء للبلاستيك",
    livePaused:"إيقاف المحاكاة", liveResume:"تشغيل المحاكاة",
    team:"عن الفريق",
    slogan:"نرجعلك نتيجة صحيحة",
    facStory:"مصنع الوفاء للبلاستيك – سحاب: 85 عامل، وفاتورته ارتفعت 30% بثلاث شهور وما حدا كان عارف السبب. هون بلشت الحكاية.",
    why:"ليش؟", emptyAlerts:"ما في تنبيهات اليوم، كل شي تمام",
    noDataYet:"ما في بيانات بعد", startAddEmp:"ابدأ بإضافة أول موظف من الزر تحت، وبعدها بتقدر تسند له مهام وتنبيهات.",
    startAddDev:"ابدأ بإضافة أول جهاز من زر «إضافة جهاز» فوق، وبعدها بتظهر قراءاته وحالته هون.",
    startAddMon:"ما في معلومات مراقبة بعد — ضيف أول معلومة من النموذج تحت (مثل استهلاك الكهرباء أو مستوى الخزان).",
    startTasks:"ما في مهام بعد — لما المسؤول يسند لك مهمة بتظهر هون مع تاريخ تسليمها.",
    chartNoData:"ما في بيانات كافية للرسم بعد — بتظهر أول ما توصل قراءات.",
    tariffTitle:"التعرفة المحلية", tariffSub:"قيم استرشادية",
    tariffTier:"الشريحة", tariffPrice:"السعر (د.أ/كيلوواط ساعة)",
    dieselLocal:"سعر السولار المحلي", perLitre:"د.أ/لتر", indicative:"استرشادي",
    patTitle:"أنماط أردنية بالاستهلاك", patWeek:"أسبوع العمل",
    patDay:"يوم صيفي — ذروة 12–4 عصرًا", patYear:"سنة كاملة",
    securityNote:"ملاحظة أمان: هاي نسخة عرض. قبل أي استخدام حقيقي، التحقق من الدخول وقاعدة البيانات بينتقلوا للخادم.",
    teamStory:"بلشت الفكرة من فاتورة مصنع بترتفع وما حدا عارف ليش. بنينا نظام بيراقب الكهرباء والسولار لحظة بلحظة، وبيحوّل كل هدر لتنبيه واضح بكلفته والمسؤول عنه — عشان التوفير يصير قرار، مش صدفة.",
    founderRole:"المؤسس — قيادة المنتج والتطوير", memberRole:"عضو فريق — يمكن تعديل الاسم والدور",
    devLog:"سجل التطوير", v1:"الإصدار الأول", v1p:"لوحة مراقبة وتنبيهات هدر ببيانات تجريبية.",
    createAccount:"إنشاء حساب", forgotPass:"نسيت كلمة السر؟", fullName:"الاسم الكامل",
    phonePlain:"رقم الهاتف", desiredUsername:"اسم المستخدم المطلوب", confirmPass:"تأكيد كلمة السر",
    submitRequest:"إرسال الطلب", accountReqSent:"تم إرسال طلبك، رح يوصلك رد من المدير",
    accountRequests:"طلبات الحسابات", resetRequests:"طلبات إعادة تعيين كلمة السر",
    approveReq:"قبول", rejectReq:"رفض", noAccountReqs:"لا طلبات حسابات معلّقة",
    noResetReqs:"لا طلبات إعادة تعيين معلّقة", setNewPass:"تعيين كلمة سر جديدة",
    newPass:"كلمة السر الجديدة", saveNewPass:"حفظ كلمة السر",
    passResetSent:"وصل طلبك للمدير", demoAccountPass:"هذا حساب تجريبي، كلمة السر 1234",
    fillAllFields:"عبّي كل الحقول أولاً", passTooShort:"كلمة السر لازم تكون 4 خانات أو أكثر",
    passMismatch:"كلمتا السر غير متطابقتين", usernamePending:"اسم المستخدم موجود بطلب معلّق — اختر غيره",
    reqApprovedToast:"تم قبول الطلب وإنشاء الحساب", reqRejectedToast:"تم رفض الطلب",
    passResetDone:"تم تعيين كلمة السر الجديدة", requestedAt:"تاريخ الطلب",
    empForgotPass:"نسيت كلمة سر موظف؟",
    empForgotSub:"اكتب اسم مستخدم الموظف ورقم هاتفه، وطلب إعادة التعيين بوصل للمدير.",
    resetReqText:"طلب إعادة تعيين كلمة السر",
    v2:"الإصدار الثاني", v2p:"موظفون ومهام وحساسات وتقارير PDF وExcel وسيناريو عرض حي.",
    emailAddr:"البريد الإلكتروني", emailOrUser:"البريد الإلكتروني أو اسم المستخدم",
    viewOnly:"هاي الصفحة للعرض فقط بحساب الموظف — التعديل من حساب المدير",
    companyName:"اسم المنشأة / الشركة", region:"المنطقة",
    signInTab:"تسجيل الدخول", signUpTab:"إنشاء حساب", haveAccount:"عندك حساب؟ سجّل دخولك",
    noAccountYet:"ما عندك حساب؟ اعمل حساب جديد", sendResetLink:"إرسال رابط إعادة التعيين",
    confirmTitle:"أكّد إيميلك", confirmSub:"وصلك إيميل تأكيد، افتحه واكبس رابط التأكيد وبعدها سجّل دخول",
    resendConfirm:"إعادة إرسال إيميل التأكيد", confirmResent:"انبعت إيميل التأكيد من جديد — شيّك إيميلك",
    backToLogin:"رجوع لتسجيل الدخول",
    resetSub:"اكتب إيميلك وبنبعتلك رابط لإعادة تعيين كلمة السر.",
    resetSentTitle:"شيّك إيميلك", resetSentSub:"وصلك إيميل، اكبس الرابط لتعيين كلمة سر جديدة",
    resetNewSub:"اكتب كلمة السر الجديدة لحسابك.", passUpdated:"تم تعيين كلمة السر الجديدة، أهلاً فيك",
    resetLinkExpiredTitle:"رابط الاستعادة منتهي", resetLinkExpiredSub:"هاد الرابط منتهي أو انستخدم قبل. اطلب رابط إعادة تعيين جديد وجرّب مرة ثانية.",
    requestNewResetLink:"طلب رابط جديد",
    passUpdatedLogin:"تم تحديث كلمة السر — سجّل دخولك فيها",
    notConnectedTitle:"النظام غير مربوط بعد",
    notConnectedSub:"حسابات الإيميل الحقيقية بتشتغل بعد ربط Supabase. هسا بتقدر تدخل بالوضع التجريبي.",
    demoAccountsLink:"دخول حسابات العرض والموظفين",
    working:"جارٍ التنفيذ…", authError:"صار خطأ — جرّب من جديد",
    authErrRate:"انبعتت إيميلات كثيرة، استنى شوي وجرّب بعد ساعة",
    authErrCreds:"الإيميل أو كلمة السر غلط — تأكد وجرّب من جديد",
    authErrUnconfirmed:"إيميلك لسا ما تأكد — افتح إيميل التأكيد واكبس الرابط، أو اطلب إيميل تأكيد جديد",
    authErrExists:"في حساب بهاد الإيميل أصلاً — سجّل دخولك أو استعيد كلمة السر",
    authErrWeakPass:"كلمة السر ضعيفة — اختار كلمة سر أطول وأقوى",
    authErrExpired:"هاد الرابط منتهي أو انستخدم قبل — اطلب رابط جديد",
    authErrNetwork:"ما في اتصال — تأكد من الإنترنت وجرّب من جديد",
    emailInvalid:"اكتب بريد إلكتروني صحيح", passMin6:"كلمة السر لازم تكون 6 خانات أو أكثر",
    setupTitle:"إعداد حسابك", setupSub:"خطوة وحدة وبتصير جاهز: عرّف منشأتك وأول فرع إلك.",
    firstBranch:"أول فرع", branchName:"اسم الفرع", branchRegion:"منطقة / مدينة الفرع",
    branchAddress:"العنوان (اختياري)", finishSetup:"إنهاء الإعداد والدخول",
    myBranches:"أفرعك", addBranch:"إضافة فرع", noBranches:"ما عندك أفرع بعد",
    noBranchesSub:"ضيف أول فرع إلك من النموذج تحت، وحدد منطقته. كل فرع بتضيفه بيبين هون بس إلك.",
    branchAdded:"تمت إضافة الفرع", branchDeleted:"تم حذف الفرع",
    accountEmptyTitle:"حسابك فاضي — وهاد الطبيعي",
    accountEmptySub:"ما في بيانات تجريبية بحسابك. بلّش بإضافة أفرعك، وبعدها بتتعبّى المنصة ببياناتك الحقيقية.",
    goBranches:"إضافة الأفرع", branchesCount:"عدد الأفرع", regionCol:"المنطقة",
    emptyPageSub:"هاي الصفحة فاضية بحسابك لحد ما تضيف بياناتك. بلّش من الأفرع.",
    roleOwner:"صاحب الحساب", setupLoadErr:"تعذر تحميل حسابك — شيّك الاتصال وجرّب من جديد",
    retryBtn:"حاول من جديد",
    employeesCount:"عدد الموظفين", devicesCount:"عدد الأجهزة", openTasksCount:"مهام مفتوحة",
    nextSteps:"خطواتك الجاية", stepBranch:"ضيف أفرعك", stepEmployee:"ضيف موظفينك",
    stepDevice:"ضيف أول جهاز قياس", stepTask:"اسند أول مهمة",
    stepDone:"تم", goEmployees:"إضافة موظف", goDevices:"إضافة جهاز", goAssign:"إسناد مهمة",
    accountReadyTitle:"حسابك جاهز", accountReadySub:"هاي أرقام حسابك الحقيقية. كل ما تضيف أفرع وموظفين وأجهزة ومهام بتتعبّى هون.",
    noEmployeesSub:"ما عندك موظفين بعد. ضيف أول موظف من النموذج تحت، وبعدها بتقدر تسند له مهام.",
    empSaved:"تم حفظ الموظف", empRemoved:"تم حذف الموظف", saveChanges:"حفظ التغييرات",
    noBranchYet:"بدون فرع", addBranchFirst:"ضيف فرع أولاً من صفحة الفروع، وبعدها ارجع هون.",
    noTasksYet:"ما في مهام بعد", noTasksSub:"اسند أول مهمة من النموذج تحت — بتظهر هون وبتضل محفوظة بحسابك.",
    taskSaved:"تم إسناد المهمة", taskCompleted:"تم إتمام المهمة", taskReopenedAcc:"أُعيد فتح المهمة",
    completeTaskBtn:"إتمام", reopenTaskBtn:"إعادة فتح", deleteTask:"حذف المهمة", taskRemoved:"تم حذف المهمة",
    dueDateOpt:"تاريخ التسليم (اختياري)",
    noDevicesYet:"ما عندك أجهزة بعد", noDevicesSub:"ضيف أول عداد أو حساس من النموذج تحت. القراءات الحية بتبلش لما الجهاز يبعت بياناته.",
    deviceSaved:"تمت إضافة الجهاز", deviceRemoved:"تم حذف الجهاز",
    serialOpt:"الرقم التسلسلي (اختياري)", readingOpt:"آخر قراءة (اختياري)",
    assetsEmptySub:"أصولك هي أجهزتك المسجلة — عدادات وحساسات وخزانات. ضيفها من صفحة الحساسات وبتظهر هون.",
    alertsEmptyTitle:"ما في تنبيهات", alertsEmptySub:"التنبيهات بتتولد من قراءات أجهزتك لما تكشف هدر. لحد ما توصل قراءات، ما رح يظهر هون شي — وهاد الصح.",
    reportsEmptyTitle:"ما في تقارير بعد", reportsEmptySub:"التقارير بتنبنى من بيانات استهلاكك الحقيقية. ضيف أجهزتك وخلّي القراءات تتجمع، وبعدها بتطلع تقاريرك من هون.",
    predictionsEmptyTitle:"ما في تنبؤات بعد", predictionsEmptySub:"التنبؤات بدها نمط استهلاك من قراءات حقيقية على مدى أيام. أول ما تتجمع بياناتك بتظهر هون.",
    savingsEmptySub:"حاسبة تقديرية بمدخلاتك إنت — عدّل الأرقام وشوف الهدر التقديري وفترة الاسترداد. توصيات التوفير الخاصة بمنشأتك بتظهر بعد ما توصل قراءات أجهزتك.",
    roiEstimateNote:"تقدير استرشادي حسب الأرقام اللي دخلتها، مش قياس من منشأتك.",
    profileSettings:"بيانات حسابك", profileSaved:"تم حفظ بيانات حسابك",
    accountEmail:"بريد الحساب", notifSettingsSub:"إعدادات الإشعارات بتنحفظ على هاد الجهاز.",
    methodAccP:"بنراقب استهلاك الكهرباء والسولار بمنشأتك من قراءات أجهزتك، وبنحوّل أي هدر لتنبيه واضح بكلفته والمسؤول عنه.",
    methodAccNote:"بيانات حسابك معزولة عن غيرك ومحفوظة بقاعدة بيانات حقيقية، وبتوصلها من أي جهاز بتسجل دخولك منه.",
    techAcc:"التقنيات المستخدمة",
    teamAccP:"ReturnTrue فريق أردني بيبني أنظمة تشغيل للمنشآت — بنبدأ من مشكلة حقيقية بالفاتورة وبنبني الحل عليها.",
    openTasksBell:"مهامك المفتوحة", noOpenTasksBell:"ما عندك مهام مفتوحة — كل شي تمام.",
    branchSaved:"تم حفظ الفرع", editBranch:"تعديل",
    connType:"طريقة الاتصال", connHttp:"HTTP", connMqtt:"MQTT", connModbus:"Modbus Gateway", connManual:"يدوي",
    intervalMin:"فترة الإرسال (دقائق)", linkedAsset:"الأصل المرتبط", assetNone:"بدون أصل مرتبط",
    minVal:"الحد الأدنى (اختياري)", maxVal:"الحد الأعلى (اختياري)", scaleFactor:"معامل التحويل",
    adminKey:"مفتاح الإدارة", adminKeyPh:"x-admin-key — بينحفظ بهالجلسة بس",
    serverDown:"تعذّر الاتصال بالخادم",
    serverDownNote:"تعذّر الاتصال بالخادم — المعروض هو البيانات المحلية والتجريبية، وبيتحدث لحاله أول ما يرجع الاتصال.",
    demoBadge:"تجريبي", realBadge:"حقيقي", noContact:"لا اتصال بعد",
    deviceKeyTitle:"تم إنشاء الجهاز على الخادم", deviceIdLabel:"معرّف الجهاز", deviceKeyLabel:"مفتاح الجهاز",
    keyOnceWarn:"انسخ مفتاح الجهاز هسا واحفظه بمكان آمن — ما رح يظهر مرة ثانية.",
    copyBtn:"نسخ", copied:"تم النسخ", copyManual:"ما قدرنا ننسخ تلقائياً — حدّد النص وانسخه يدوياً",
    curlExample:"مثال إرسال قراءة (curl)", closeBtn:"إغلاق", savingDevice:"جارٍ الحفظ…",
    devSavedLocal:"انحفظ الجهاز محلياً", rangeBad:"الحد الأدنى لازم يكون أصغر من الحد الأعلى",
    intervalBad:"فترة الإرسال لازم تكون رقم أكبر من صفر", scaleBad:"معامل التحويل لازم يكون رقم غير الصفر",
    liveUpdated:"آخر تحديث للقراءات الحية",
    schemaOutdatedTitle:"قاعدة البيانات بدها تحديث", schemaOutdatedSub:"القراءات والتنبيهات المحفوظة وبنود المراقبة وصلاحيات الموظفين وربط الأجهزة بدها جداول وأعمدة جديدة. افتح Supabase ثم SQL Editor، وشغّل ملف supabase/schema.sql كاملاً من جديد — آمن على بياناتك وما بيحذف شي. لحد ما تشغّله، باقي حسابك شغال عادي.",
    readings:"القراءات", readingsSub:"إدخال يدوي أو استيراد CSV — منها بتتعبّى النظرة العامة والرسوم والتنبيهات والتقارير.",
    addReading:"إضافة قراءة", readingKind:"نوع القراءة",
    kindElectricity:"كهرباء (kWh)", kindDiesel:"سولار / ديزل (لتر)",
    readingValue:"القيمة", readingCostOpt:"الكلفة (د.أ) — اختياري",
    readingDate:"تاريخ القراءة", readingDeviceOpt:"الجهاز (اختياري)",
    noDevice:"بدون جهاز", readingSaved:"تم حفظ القراءة",
    readingDeleted:"تم حذف القراءة", deleteReading:"حذف القراءة",
    noReadingsYet:"ما في قراءات بعد", readingsEmptySub:"ضيف أول قراءة كهرباء أو سولار من النموذج، أو استورد ملف CSV. بدون قراءات بتضل الأرقام أصفار — وهاد الصح، ما في بيانات تجريبية بحسابك.",
    valueRequired:"اكتب قيمة القراءة أولاً", branchRequiredForReading:"اختر الفرع أولاً — ضيف فرع من صفحة الفروع إذا ما عندك",
    costAutoNote:"إذا تركت الكلفة فاضية بتنحسب من تعرفة الكهرباء أو سعر لتر السولار الاسترشادي 0.685 د.أ.", importReadings:"استيراد قراءات CSV",
    importReadingsSub:"الأعمدة: date,kind,value,cost,branch — النوع electricity أو diesel، والكلفة والفرع اختياريان (الفرع بالاسم).", csvImported:"تم استيراد {n} قراءة وحفظها بحسابك",
    csvImportErr:"تعذر قراءة الملف — تأكد من الأعمدة: date,kind,value,cost,branch", csvSkipped:"وتخطينا {n} صف غير صالح",
    csvTemplate:"تنزيل قالب CSV", dateCol:"التاريخ",
    kindCol:"النوع", stepReading:"ضيف أول قراءة",
    goReadings:"إضافة قراءة", latestAlerts:"آخر التنبيهات",
    latestTasks:"آخر المهام المفتوحة", wasteFormulaNote:"الهدر بينحسب من تجاوز الاستهلاك اليومي لمتوسطه اليومي بآخر 30 يوم، وبيتحول لكلفة بسعر الوحدة الفعلي من قراءاتك.",
    savingFormulaNote:"التوفير المتوقع تقدير: 62% من الهدر المكتشف، نفس معامل حاسبة العائد.", branchCost30:"كلفة آخر 30 يوم",
    wasteCol:"الهدر المكتشف", branchRankSub:"ترتيب حسب كلفة القراءات بآخر 30 يوم (د.أ)",
    mapUnknownNote:"فرع ما تعرّفنا على منطقته بينحط قريب من عمّان — اكتب اسم المدينة بحقل المنطقة عشان يثبت بمكانه الصح.", manualReadingOnly:"آخر قراءة بتنكتب بس للإدخال اليدوي — الأجهزة المربوطة بتبعت قراءاتها لحالها.",
    deviceApiTitle:"ربط الجهاز عبر API", deviceApiSub:"الجهاز انحفظ بحسابك. إذا دخّلت مفتاح الإدارة، بننشئ الجهاز على الخادم كمان وبيطلعلك مفتاحه ومثال إرسال قراءة.",
    connectDeviceApi:"إنشاء الجهاز على الخادم", apiNotAvailable:"تعذّر إنشاء الجهاز على الخادم (مفتاح إدارة غلط أو الواجهة مش مفعّلة) — الجهاز محفوظ بـ Supabase بس، وبتقدر تدخل قراءاته يدوياً أو بـ CSV.",
    savedSupabaseOnly:"انحفظ الجهاز بحسابك بـ Supabase.", editDevice:"تعديل الجهاز",
    deviceUpdated:"تم حفظ تعديلات الجهاز", otherDevices:"عدادات وحساسات أخرى",
    noTanks:"ما في خزانات مسجلة — ضيف جهاز نوعه خزان من صفحة الحساسات.", noGenerators:"ما في مولدات مسجلة — ضيف جهاز نوعه سولار/مولد من صفحة الحساسات.",
    noFleet:"ما في مركبات مسجلة — ضيف جهاز GPS من صفحة الحساسات.", empLoginNote:"الصلاحيات واسم المستخدم بينحفظوا بحسابك، بس دخول الموظف الحقيقي باسمه ما بيشتغل بعد — بده حسابات دخول منفصلة لكل موظف (Supabase Auth)، وهي خطوة جاية. لحد وقتها إنت بتدير كل شي من حسابك.",
    usernameRequired:"اكتب اسم مستخدم للموظف", monSaved:"تم حفظ بند المراقبة",
    monDeleted:"تم حذف بند المراقبة", facsEmptySub:"منشآتك هي أفرعك. ضيف أول منشأة من النموذج تحت، وبعدها عرّف بنود مراقبتها.",
    viewBranch:"عرض الفرع", monitoredFor:"بنود مراقبة",
    alertsGuidance:"التنبيهات بتتولد تلقائياً من قراءاتك وأجهزتك: خزان قرب يخلص، قراءة برا حدودها، جهاز منقطع أو بطارية منخفضة، ويوم استهلاكه أعلى من متوسطه بـ40% أو أكثر.", assignCreatesTask:"الإسناد بينشئ مهمة حقيقية للموظف وبيحفظ التنبيه بحسابك.",
    reopenAlert:"إعادة فتح التنبيه", alertReopened:"أُعيد فتح التنبيه",
    recsEmpty:"ما في توصيات بعد", recsEmptySub:"التوصيات بتنبنى على قراءاتك وأجهزتك الحقيقية. ضيف قراءات كهرباء وسولار وبتظهر هون بكلفتها.",
    basedOnYourData:"مبنية على بيانات حسابك", predEmptyTank:"ما في بيانات خزان بعد — ضيف جهاز خزان وقراءات مستوى عشان نحسب النفاد.",
    predEmptyPeak:"ما في قراءات كهرباء كافية بعد — بعد أيام من القراءات بنحدد يوم الذروة الجاي.", predEmptyGen:"ما في مولدات أو أجهزة منقطعة بعد — الصيانة المتوقعة بتظهر من حالة أجهزتك.",
    predBasedOn:"من قراءات وحالة أجهزة حسابك", reportFootAcc:"تقرير مبني على قراءات حسابك الحقيقية",
    elecTotal:"استهلاك الكهرباء", dieselTotal:"استهلاك السولار",
    readingsCount:"عدد القراءات", periodCost:"كلفة الفترة",
    supabaseConn:"قاعدة بيانات Supabase", lastReadingAt:"آخر قراءة وصلت",
    recentActivity:"آخر نشاط بالحساب", noActivity:"ما في نشاط بعد",
    usersAccSub:"إنت صاحب الحساب. الموظفون تحت بأسماء مستخدميهم وصلاحياتهم المحفوظة.", methodDataTitle:"كيف بينحسب الهدر والتنبيه",
    methodDataP:"بنقارن استهلاك كل يوم بمتوسطه اليومي من قراءاتك: التجاوز بينحسب هدراً مكتشفاً بكلفته الفعلية، واليوم اللي بيزيد عن متوسطه بـ40% أو أكثر بيولّد تنبيه. كلفة الكهرباء بدون كلفة مدخلة بتنحسب من شرائح التعرفة، والسولار بسعر استرشادي 0.685 د.أ/لتر، وبتقدر تدخل الكلفة الحقيقية مع كل قراءة.", teamEmployees:"موظفو المنشأة",
    noTeamEmployees:"ما ضفت موظفين بعد — بيظهروا هون من صفحة الموظفين.", assetsReadingsNote:"قراءات الخزان والحرارة وGPS بتنحفظ للجهاز وما بتنحسب بكلفة الاستهلاك — الكلفة من قراءات الكهرباء والسولار بس.",
    monthPattern:"استهلاك آخر 12 شهر", weekPatternSub:"متوسط الاستهلاك حسب يوم الأسبوع من قراءاتك",
    openAlertsBell:"تنبيهات مفتوحة", noOpenAlertsBell:"ما في تنبيهات مفتوحة — كل شي تمام.", resolvedBell:"مهام انحلت", noResolvedBell:"ما في مهام انحلت جديدة.",
    deviceRangeNote:"حدود القراءة الطبيعية", maintAssignNote:"إسناد الصيانة بينشئ مهمة حقيقية للموظف.",
    tankDaysUnknown:"النفاد بينحسب بعد قراءات مستوى على أيام",
  },
  en: {
    title:"Energy & Fuel Waste-Prevention Platform", brand:"Energy & Fuel Platform", loginHead:"Know where your money goes on electricity and diesel", loginSub:"By ReturnTrue — sign in to continue",
    user:"Username", pass:"Password", login:"Sign in", logout:"Log out", menu:"Menu",
    demo:"Demo data",
    wrong:"Incorrect username or password", live:"Live", search:"Search pages…",
    home:"Home", monitoring:"Monitoring", analysis:"Analysis & Reports", admin:"Administration", about:"About",
    overview:"Overview", prices:"Global Fuel Prices", alerts:"Alerts", tasks:"My Tasks",
    assets:"Assets", branches:"Branches", reports:"Reports & Download", savings:"Savings & ROI",
    predictions:"Predictions", settings:"Settings & Roles", methodology:"Methodology & Tech",
    roleAdmin:"Admin", roleManager:"Operations Manager", roleTech:"Maintenance Technician",
    monthlyCost:"Monthly energy & fuel cost", detectedWaste:"Detected waste / month",
    expectedSaving:"Expected saving / month", activeAlerts:"Active alerts", jod:"JOD",
    elecChart:"Electricity use vs expected", elecSub:"kWh per day",
    fuelChart:"Diesel consumption", fuelSub:"Litres per day",
    actual:"Actual", expected:"Expected",
    activeFacs:"Active facilities", monStatus:"Monitoring status",
    pricesTitle:"Live Global Fuel Price Monitoring",
    pricesSub:"Real prices, refreshed every minute.",
    source:"Source", updated:"Last updated", refresh:"Refresh now",
    priceError:"Prices unreachable, try again shortly.",
    priceLoading:"Fetching real prices…",
    impact:"Impact on monthly diesel cost",
    brent:"Brent Crude", wti:"WTI Crude", heatingOil:"Heating Oil / Diesel",
    rbob:"RBOB Gasoline", natGas:"Natural Gas",
    severity:"Severity", urgent:"Urgent", medium:"Medium", low:"Low",
    alertCol:"Alert", assetCol:"Asset", costCol:"Est. cost", statusCol:"Status", ownerCol:"Owner",
    open:"Open", assigned:"Assigned", resolved:"Resolved", all:"All",
    cause:"Likely cause", action:"Recommended action", assignTo:"Assign owner", chooseEmployee:"Choose employee", resolve:"Resolve alert",
    tanks:"Diesel Tanks", generators:"Generators", fleet:"Fleet",
    level:"Level", runOut:"Expected run-out", hours:"Running hours", nextService:"Next service",
    ready:"Ready", serviceDue:"Service due", consumption:"Consumption", highCons:"High consumption", normalCons:"Within normal",
    branchRank:"Branches ranked by waste", wastePerM2:"Waste per m²",
    branchMap:"Branch Map", branchMapSub:"Pin colour shows waste level",
    wasteHigh:"High waste", wasteMed:"Medium waste", wasteLow:"Low waste",
    reportsTitle:"Reports & Download", period:"Period", d7:"Last 7 days", d30:"Last 30 days", d90:"Last 90 days",
    dlPdf:"Download PDF Report", dlPdfSub:"Official summary for management",
    dlXls:"Download Excel", dlXlsSub:"Consumption and alert data",
    importTitle:"Import consumption data", importSub:"Paste CSV or upload a file.",
    importBtn:"Import", template:"Download CSV template", imported:"Imported {n} rows and updated the charts",
    importErr:"Could not read the data.",
    recs:"Saving Recommendations", addToPlan:"Add to plan", inPlan:"In plan ✓", planTotal:"Plan saving / month",
    roi:"ROI Calculator", bill:"Monthly electricity bill (JOD)", diesel:"Monthly diesel use (litres)",
    fleetSize:"Fleet vehicles", implCost:"Implementation cost (JOD)",
    estWaste:"Estimated waste / month", payback:"Payback period", months:"months",
    netAnnual:"Net annual saving", threeYear:"Cumulative saving over 3 years",
    predTank:"Main diesel tank run-out", predPeak:"Next electricity peak", predGen:"Generator maintenance",
    confidence:"Confidence", basedOn:"Based on consumption pattern",
    users:"Users & Roles", audit:"Audit Log", integrations:"Integrations",
    notif:"Notification Settings", whatsapp:"WhatsApp alerts", email:"Email alerts",
    connected:"Connected", demoConn:"Demo", lastSync:"Last sync",
    smartMeters:"Smart meters", tankSensors:"Tank sensors", gps:"Fleet GPS", accounting:"Accounting system",
    method:"ReturnTrue Methodology", tech:"Production Technologies", contact:"Contact us",
    methodP:"We find where money leaks, then build the fix.",
    problem:"The Problem", solution:"The Solution", built:"What We Built",
    problemP:"High bills with no visibility into where waste happens.",
    solutionP:"Unified monitoring, alerts, saving plan.",
    builtP:"Dashboard, alerts, reports and live fuel prices.",
    noTasks:"No open tasks right now",
    facility:"Facility", factory:"Factory", hotel:"Hotel", hospital:"Hospital", mall:"Mall",
    facs:"Facilities", addFac:"Add facility", facName:"Facility name", useFac:"Activate", facType:"Facility type", facTypePh:"e.g. Factory / Hotel / Hospital / Mall", facSub:"Active facilities combine in overview and reports.", mon:"Monitored information", viewMon:"View / Monitor", monItem:"Item", unit:"Unit", curVal:"Current value", thresh:"Alert threshold (optional)", addItem:"Add item", inactiveFac:"Inactive", deactFac:"Deactivate", lastFac:"At least one facility must stay active", noAlerts:"No alerts assigned to you right now", noMon:"No monitored items yet", monBy:"Added by the admin or facility manager",
    saved:"Saved", alertResolved:"Alert resolved", alertAssigned:"Owner assigned", taskAlreadyAssigned:"Task already assigned to this employee", duplicateExists:"Already exists — no duplicate was created", duplicateReading:"This reading is already recorded — no duplicate was created", taskTransferred:"Task moved to the new employee",
    footerDemo:"Operational data is demo. Fuel prices are real.",
    employees:"Employees", assign:"Assign Tasks", empPageSub:"Employees, types and permissions",
    addEmployee:"Add Employee", empName:"Employee name", empType:"Employee type", specialty:"Specialty (optional)",
    branch:"Branch", phone:"Phone (optional)", empList:"Employees",
    typeMaintenance:"Maintenance Technician", typeElectrician:"Electrician", typeDiesel:"Diesel & Generator Technician",
    typeFleet:"Fleet Officer", typeSupervisor:"Branch Supervisor", typeOther:"Other",
    openTasks:"Open tasks", doneTasks:"Completed tasks", deleteEmp:"Delete",
    empAdded:"Employee added", empDeleted:"Employee deleted", empNameRequired:"Enter the employee name first",
    createTask:"Assign a New Task", taskTitle:"Task title", taskDesc:"Task description (optional)",
    assignee:"Assign task to employee", priority:"Task priority", dueDate:"Task delivery date",
    related:"Related asset (optional)", relatedNone:"No link", pickAlert:"Pick an alert (optional)", noAlert:"No alert", noOpenAlerts:"No open alerts right now", alertDetail:"Alert details",
    assignTask:"Assign Task", taskAssigned:"Task assigned", taskTitleRequired:"Enter the task title first",
    noEmployees:"No employees yet",
    tasksList:"All Tasks", inProgress:"In progress", doneStatus:"Completed",
    due:"Delivery date", noDue:"No date", unassigned:"Unassigned",
    completeBox:"Complete this task", completionComment:"Extra comment (optional)",
    confirmDone:"Confirm Completion", taskDoneToast:"Task completion recorded", doneNoteRequired:"Write the completion note to confirm",
    completedBy:"Completed by", completedAt:"Completed at", reopen:"Reopen", taskReopened:"Task reopened",
    myOpenTasks:"My open tasks", myDoneTasks:"My completed tasks", noDoneTasks:"No completed tasks yet",
    linkedAlert:"Linked alert", viewTask:"View Task", taskCol:"Task",
    empUsername:"Employee username", empPassword:"Employee password",
    usernameCol:"Username", passwordCol:"Password",
    permissions:"Page permissions", permHint:"By type — adjust if needed",
    loginActive:"Login active", loginInactive:"Login deactivated",
    deactivate:"Deactivate login", activate:"Activate login", editEmp:"Edit",
    saveEmp:"Save changes", cancelEdit:"Cancel edit", showPass:"Show", hidePass:"Hide",
    usernameTaken:"Username taken — choose another",
    credRequired:"Enter a username and password for the employee", passKeep:"Leave empty to keep the current one",
    deactivatedLogin:"Login deactivated",
    empUpdated:"Employee changes saved", statusActive:"Active", statusInactive:"Deactivated",
    repTitle:"Energy & Fuel Waste-Prevention Report", repInfo:"Report information", issued:"Issued",
    kpis:"Indicators", topAlerts:"Top alerts", assetsSum:"Asset summary",
    demoFoot:"Demo data — for presentation only", typeCol:"Type", detailsCol:"Details",
    valueCol:"Value", unitCol:"Unit", alertUnit:"alerts", daysWord:"days",
    vsPrev:"vs previous period", today:"Today", pickDate:"Choose delivery date", clearDate:"Clear", notifs:"Your notifications", myAssigned:"Tasks assigned to you", yourAlerts:"Your alerts",
    sensors:"Sensors & Meters Tracking", devTotal:"Total devices", devOnline:"Online", devInter:"Intermittent", devOffline:"Offline", devLowBat:"Low battery",
    deviceCol:"Device", serial:"Serial number", devType:"Device type", locCol:"Facility / Branch", lastReading:"Last reading", lastContact:"Last contact", battery:"Battery", signal:"Signal strength",
    searchDevice:"Search by device name or serial…", allStatus:"All statuses", allTypes:"All types", noDevices:"No devices match the filters",
    devMeter:"Smart electricity meter", devTank:"Tank level sensor", devTemp:"Temperature sensor", devDiesel:"Diesel meter", devGps:"Fleet GPS",
    maintNote:"Maintenance note", recentReadings:"Recent readings", assignMaint:"Assign Maintenance Task", wired:"Mains powered",
    agoNow:"Just now", agoMin:"{n} min ago", agoHour:"{n} h ago", agoDay:"{n} d ago",
    addDevice:"Add Device", devName:"Device name", devNamePh:"e.g. Tank level sensor 3",
    serialPh:"Optional — auto-generated if left empty", initStatus:"Initial status",
    devNameRequired:"Enter the device name first", serialTaken:"Serial number already used — choose another",
    devAdded:"Device added", devDeleted:"Device deleted", cancelBtn:"Cancel", branchCol:"Branch",
    demoEnter:"Demo Entry", demoEnterSub:"Enter the system directly, no typing needed",
    tagline:"A Jordanian system that catches waste before it reaches your bill",
    savingThisMonth:"Saving this month", savingYtd:"Saving year to date", ytdMonths:"11 months",
    wasteGap:"Above expected", patPeak:"Peak", patNormal:"Normal", patLow:"Low",
    elecNow:"Electricity use now", tankNow:"Main diesel tank level",
    scenario:"Run Scenario", scenarioStop:"Stop Scenario",
    sc1:"New alert: unexplained drop in the main diesel tank",
    sc2:"Alert assigned to Abu Mohammad (generator technician)",
    sc3:"Abu Mohammad completed the task",
    sc4:"Savings increased after closing the alert",
    tourNext:"Next", tourSkip:"Skip", tourDone:"Start", replayTour:"Replay guided tour",
    tour1t:"Alerts live here", tour1p:"Every detected waste arrives as an alert with its cost and owner; the bell counts them.",
    tour2t:"Savings live here", tour2p:"The big number is this month's achieved saving, with live indicators and charts below.",
    tour3t:"Reports live here", tour3p:"Reports & Download produces an official PDF and a ready Excel file for management.",
    newAlertToast:"New alert: sudden electricity peak at Al-Wafa Plastics Factory",
    livePaused:"Pause simulation", liveResume:"Resume simulation",
    team:"About the Team",
    slogan:"We bring you a true result",
    facStory:"Al-Wafa Plastics Factory – Sahab: 85 workers, and its bill rose 30% in three months with no one knowing why. That is where the story began.",
    why:"Why?", emptyAlerts:"No alerts today, everything is fine",
    noDataYet:"No data yet", startAddEmp:"Start by adding the first employee with the button below, then you can assign tasks and alerts.",
    startAddDev:"Start by adding the first device with the Add device button above; its readings and status will appear here.",
    startAddMon:"No monitored items yet — add the first one with the form below (e.g. electricity use or tank level).",
    startTasks:"No tasks yet — when a task is assigned to you it will appear here with its delivery date.",
    chartNoData:"Not enough data to chart yet — it will appear once readings arrive.",
    tariffTitle:"Local Tariffs", tariffSub:"Indicative values",
    tariffTier:"Tier", tariffPrice:"Price (JOD/kWh)",
    dieselLocal:"Local diesel price", perLitre:"JOD/litre", indicative:"Indicative",
    patTitle:"Jordanian consumption patterns", patWeek:"Working week",
    patDay:"Summer day — peak 12–4 pm", patYear:"Full year",
    securityNote:"Security note: this is a presentation version. Before any real use, login verification and the database move to the server.",
    teamStory:"The idea started with a factory bill that kept rising with no one knowing why. We built a system that watches electricity and diesel moment by moment and turns every waste into a clear alert with its cost and owner — so saving becomes a decision, not luck.",
    founderRole:"Founder — product and development lead", memberRole:"Team member — name and role can be edited",
    devLog:"Development log", v1:"Version 1", v1p:"Monitoring dashboard and waste alerts with sample data.",
    createAccount:"Create account", forgotPass:"Forgot password?", fullName:"Full name",
    phonePlain:"Phone number", desiredUsername:"Desired username", confirmPass:"Confirm password",
    submitRequest:"Send request", accountReqSent:"Your request was sent; the manager will reply",
    accountRequests:"Account requests", resetRequests:"Password reset requests",
    approveReq:"Approve", rejectReq:"Reject", noAccountReqs:"No pending account requests",
    noResetReqs:"No pending password reset requests", setNewPass:"Set a new password",
    newPass:"New password", saveNewPass:"Save password",
    passResetSent:"Your request reached the manager", demoAccountPass:"This is a demo account; the password is 1234",
    fillAllFields:"Fill in all fields first", passTooShort:"Password must be at least 4 characters",
    passMismatch:"Passwords do not match", usernamePending:"Username is in a pending request — choose another",
    reqApprovedToast:"Request approved and account created", reqRejectedToast:"Request rejected",
    passResetDone:"New password set", requestedAt:"Requested",
    empForgotPass:"Forgot an employee password?",
    empForgotSub:"Enter the employee username and phone number; the reset request goes to the manager.",
    resetReqText:"Requested a password reset",
    v2:"Version 2", v2p:"Employees, tasks, sensors, PDF/Excel reports and a live presentation scenario.",
    emailAddr:"Email address", emailOrUser:"Email or username",
    viewOnly:"This page is view-only for employee accounts — edits are made from the manager account",
    companyName:"Facility / company name", region:"Region",
    signInTab:"Sign in", signUpTab:"Create account", haveAccount:"Already have an account? Sign in",
    noAccountYet:"No account yet? Create a new one", sendResetLink:"Send reset link",
    confirmTitle:"Confirm your email", confirmSub:"You received a confirmation email. Open it, tap the confirmation link, then sign in.",
    resendConfirm:"Resend confirmation email", confirmResent:"Confirmation email sent again — check your email",
    backToLogin:"Back to sign in",
    resetSub:"Enter your email and we will send you a link to reset your password.",
    resetSentTitle:"Check your email", resetSentSub:"You received an email. Tap the link to set a new password.",
    resetNewSub:"Enter a new password for your account.", passUpdated:"New password saved. Welcome back.",
    resetLinkExpiredTitle:"Recovery link expired", resetLinkExpiredSub:"This link has expired or was already used. Request a new reset link and try again.",
    requestNewResetLink:"Request a new link",
    passUpdatedLogin:"Password updated — sign in with it",
    notConnectedTitle:"System not connected yet",
    notConnectedSub:"Real email accounts work after Supabase is connected. For now you can enter in demo mode.",
    demoAccountsLink:"Demo and employee accounts sign-in",
    working:"Working…", authError:"Something went wrong — try again",
    authErrRate:"Too many emails were sent. Wait a bit and try again in an hour.",
    authErrCreds:"Wrong email or password — check them and try again",
    authErrUnconfirmed:"Your email is not confirmed yet — open the confirmation email and tap the link, or request a new one",
    authErrExists:"An account with this email already exists — sign in or reset your password",
    authErrWeakPass:"Password is too weak — choose a longer, stronger password",
    authErrExpired:"This link has expired or was already used — request a new link",
    authErrNetwork:"No connection — check your internet and try again",
    emailInvalid:"Enter a valid email address", passMin6:"Password must be at least 6 characters",
    setupTitle:"Set up your account", setupSub:"One step and you are ready: define your facility and your first branch.",
    firstBranch:"First branch", branchName:"Branch name", branchRegion:"Branch region / city",
    branchAddress:"Address (optional)", finishSetup:"Finish setup and enter",
    myBranches:"Your branches", addBranch:"Add branch", noBranches:"No branches yet",
    noBranchesSub:"Add your first branch with the form below and set its region. Branches you add appear here, only for you.",
    branchAdded:"Branch added", branchDeleted:"Branch deleted",
    accountEmptyTitle:"Your account is empty — that is expected",
    accountEmptySub:"No demo data in your account. Start by adding your branches, then the platform fills with your real data.",
    goBranches:"Add branches", branchesCount:"Branches", regionCol:"Region",
    emptyPageSub:"This page is empty in your account until you add your data. Start with branches.",
    roleOwner:"Account owner", setupLoadErr:"Could not load your account — check the connection and try again",
    retryBtn:"Try again",
    employeesCount:"Employees", devicesCount:"Devices", openTasksCount:"Open tasks",
    nextSteps:"Your next steps", stepBranch:"Add your branches", stepEmployee:"Add your employees",
    stepDevice:"Add your first meter or sensor", stepTask:"Assign your first task",
    stepDone:"Done", goEmployees:"Add an employee", goDevices:"Add a device", goAssign:"Assign a task",
    accountReadyTitle:"Your account is ready", accountReadySub:"These are your real account numbers. As you add branches, employees, devices and tasks, they fill in here.",
    noEmployeesSub:"No employees yet. Add your first employee with the form below, then you can assign them tasks.",
    empSaved:"Employee saved", empRemoved:"Employee deleted", saveChanges:"Save changes",
    noBranchYet:"No branch", addBranchFirst:"Add a branch first from the Branches page, then come back here.",
    noTasksYet:"No tasks yet", noTasksSub:"Assign your first task with the form below — it appears here and stays saved in your account.",
    taskSaved:"Task assigned", taskCompleted:"Task completed", taskReopenedAcc:"Task reopened",
    completeTaskBtn:"Complete", reopenTaskBtn:"Reopen", deleteTask:"Delete task", taskRemoved:"Task deleted",
    dueDateOpt:"Due date (optional)",
    noDevicesYet:"No devices yet", noDevicesSub:"Add your first meter or sensor with the form below. Live readings start when the device sends its data.",
    deviceSaved:"Device added", deviceRemoved:"Device deleted",
    serialOpt:"Serial number (optional)", readingOpt:"Last reading (optional)",
    assetsEmptySub:"Your assets are your registered devices — meters, sensors and tanks. Add them from the Sensors page and they appear here.",
    alertsEmptyTitle:"No alerts", alertsEmptySub:"Alerts are generated from your device readings when waste is detected. Until readings arrive, nothing shows here — and that is correct.",
    reportsEmptyTitle:"No reports yet", reportsEmptySub:"Reports are built from your real consumption data. Add your devices, let readings accumulate, then your reports come from here.",
    predictionsEmptyTitle:"No predictions yet", predictionsEmptySub:"Predictions need a consumption pattern from real readings over days. Once your data accumulates, they appear here.",
    savingsEmptySub:"An estimator using your own inputs — adjust the numbers to see estimated waste and payback. Savings recommendations for your facility appear after your device readings arrive.",
    roiEstimateNote:"An indicative estimate from the numbers you entered, not a measurement from your facility.",
    profileSettings:"Your account details", profileSaved:"Account details saved",
    accountEmail:"Account email", notifSettingsSub:"Notification settings are saved on this device.",
    methodAccP:"We monitor electricity and diesel consumption in your facility from your device readings, and turn any waste into a clear alert with its cost and owner.",
    methodAccNote:"Your account data is isolated from everyone else, stored in a real database, and reachable from any device you sign in on.",
    techAcc:"Technologies used",
    teamAccP:"ReturnTrue is a Jordanian team building operations systems for facilities — we start from a real problem in the bill and build the solution on it.",
    openTasksBell:"Your open tasks", noOpenTasksBell:"No open tasks — all clear.",
    branchSaved:"Branch saved", editBranch:"Edit",
    connType:"Connection method", connHttp:"HTTP", connMqtt:"MQTT", connModbus:"Modbus Gateway", connManual:"Manual",
    intervalMin:"Send interval (minutes)", linkedAsset:"Linked asset", assetNone:"No linked asset",
    minVal:"Minimum (optional)", maxVal:"Maximum (optional)", scaleFactor:"Scale factor",
    adminKey:"Admin key", adminKeyPh:"x-admin-key — kept for this session only",
    serverDown:"Could not reach the server",
    serverDownNote:"Could not reach the server — showing local and demo data; it refreshes on its own once the connection is back.",
    demoBadge:"Demo", realBadge:"Real", noContact:"No contact yet",
    deviceKeyTitle:"Device created on the server", deviceIdLabel:"Device ID", deviceKeyLabel:"Device key",
    keyOnceWarn:"Copy the device key now and keep it somewhere safe — it will not be shown again.",
    copyBtn:"Copy", copied:"Copied", copyManual:"Automatic copy failed — select the text and copy it manually",
    curlExample:"Send a reading (curl example)", closeBtn:"Close", savingDevice:"Saving…",
    devSavedLocal:"Device saved locally", rangeBad:"Minimum must be smaller than maximum",
    intervalBad:"Send interval must be a number above zero", scaleBad:"Scale factor must be a non-zero number",
    liveUpdated:"Live readings last updated",
    schemaOutdatedTitle:"Database update needed", schemaOutdatedSub:"Readings, saved alerts, monitored items, employee permissions and device connections need new tables and columns. Open Supabase, then SQL Editor, and re-run the whole supabase/schema.sql file — it is safe for your data and deletes nothing. Until then, the rest of your account works normally.",
    readings:"Readings", readingsSub:"Manual entry or CSV import — the overview, charts, alerts and reports are built from these.",
    addReading:"Add reading", readingKind:"Reading kind",
    kindElectricity:"Electricity (kWh)", kindDiesel:"Diesel (litres)",
    readingValue:"Value", readingCostOpt:"Cost (JOD) — optional",
    readingDate:"Reading date", readingDeviceOpt:"Device (optional)",
    noDevice:"No device", readingSaved:"Reading saved",
    readingDeleted:"Reading deleted", deleteReading:"Delete reading",
    noReadingsYet:"No readings yet", readingsEmptySub:"Add your first electricity or diesel reading, or import a CSV file. Without readings the numbers stay at zero — that is correct, there is no demo data in your account.",
    valueRequired:"Enter the reading value first", branchRequiredForReading:"Choose a branch first — add one from the Branches page if you have none",
    costAutoNote:"Leave cost empty and it is calculated from the electricity tariff or the indicative diesel price of 0.685 JOD/L.", importReadings:"Import readings CSV",
    importReadingsSub:"Columns: date,kind,value,cost,branch — kind is electricity or diesel; cost and branch (by name) are optional.", csvImported:"Imported {n} readings into your account",
    csvImportErr:"Could not read the file — check the columns: date,kind,value,cost,branch", csvSkipped:"and skipped {n} invalid rows",
    csvTemplate:"Download CSV template", dateCol:"Date",
    kindCol:"Kind", stepReading:"Add your first reading",
    goReadings:"Add reading", latestAlerts:"Latest alerts",
    latestTasks:"Latest open tasks", wasteFormulaNote:"Waste is the amount daily consumption exceeds its daily average over the last 30 days, priced at your actual unit cost from your readings.",
    savingFormulaNote:"Expected saving is an estimate: 62% of detected waste, the same factor as the ROI calculator.", branchCost30:"Last 30 days cost",
    wasteCol:"Detected waste", branchRankSub:"Ranked by reading cost over the last 30 days (JOD)",
    mapUnknownNote:"A branch whose region is not recognised is placed near Amman — put the city name in the region field to pin it correctly.", manualReadingOnly:"Last reading is entered only for manual devices — connected devices send their own readings.",
    deviceApiTitle:"Connect device via API", deviceApiSub:"The device is saved in your account. If you enter the admin key, we also create it on the server and show its key and a send example.",
    connectDeviceApi:"Create device on server", apiNotAvailable:"Could not create the device on the server (wrong admin key or endpoint not enabled) — the device is saved in Supabase only, and you can enter its readings manually or by CSV.",
    savedSupabaseOnly:"Device saved in your Supabase account.", editDevice:"Edit device",
    deviceUpdated:"Device changes saved", otherDevices:"Other meters and sensors",
    noTanks:"No tanks registered — add a tank device from the Sensors page.", noGenerators:"No generators registered — add a diesel/generator device from the Sensors page.",
    noFleet:"No vehicles registered — add a GPS device from the Sensors page.", empLoginNote:"Permissions and usernames are saved in your account, but real employee sign-in does not work yet — it needs separate login accounts per employee (Supabase Auth), a coming step. Until then you manage everything from your account.",
    usernameRequired:"Enter a username for the employee", monSaved:"Monitored item saved",
    monDeleted:"Monitored item deleted", facsEmptySub:"Your facilities are your branches. Add the first facility below, then define its monitored items.",
    viewBranch:"View branch", monitoredFor:"Monitored items of",
    alertsGuidance:"Alerts generate automatically from your readings and devices: a tank running low, a reading outside its limits, a disconnected device or low battery, and a day 40%+ above its average.", assignCreatesTask:"Assigning creates a real task for the employee and saves the alert in your account.",
    reopenAlert:"Reopen alert", alertReopened:"Alert reopened",
    recsEmpty:"No recommendations yet", recsEmptySub:"Recommendations are built from your real readings and devices. Add electricity and diesel readings and they will appear here with their cost.",
    basedOnYourData:"Based on your account data", predEmptyTank:"No tank data yet — add a tank device and level readings so we can estimate run-out.",
    predEmptyPeak:"Not enough electricity readings yet — after a few days of readings we will pinpoint the next peak day.", predEmptyGen:"No generators or disconnected devices yet — expected maintenance appears from your device status.",
    predBasedOn:"From your account readings and device status", reportFootAcc:"Report built from your real account readings",
    elecTotal:"Electricity use", dieselTotal:"Diesel use",
    readingsCount:"Readings", periodCost:"Period cost",
    supabaseConn:"Supabase database", lastReadingAt:"Last reading received",
    recentActivity:"Recent account activity", noActivity:"No activity yet",
    usersAccSub:"You are the account owner. Employees below with their saved usernames and permissions.", methodDataTitle:"How waste and alerts are calculated",
    methodDataP:"We compare each day's consumption with its daily average from your readings: the excess counts as detected waste at its actual cost, and a day 40% or more above its average raises an alert. Electricity cost without an entered cost uses the tariff tiers, diesel uses an indicative 0.685 JOD/L, and you can enter the real cost with every reading.", teamEmployees:"Facility employees",
    noTeamEmployees:"No employees added yet — they appear here from the Employees page.", assetsReadingsNote:"Tank, temperature and GPS readings are saved for the device and are not counted in consumption cost — cost comes from electricity and diesel readings only.",
    monthPattern:"Last 12 months consumption", weekPatternSub:"Average consumption by weekday from your readings",
    openAlertsBell:"Open alerts", noOpenAlertsBell:"No open alerts — all clear.", resolvedBell:"Resolved tasks", noResolvedBell:"No newly resolved tasks.",
    deviceRangeNote:"Normal reading range", maintAssignNote:"Assigning maintenance creates a real task for the employee.",
    tankDaysUnknown:"Run-out is estimated after level readings over several days",
  },
};

const FACILITIES = {
  factory:{cost:48317,waste:6913,saving:4380,dieselLitres:18473,elec:4917,fuel:723},
  hotel:{cost:36482,waste:5117,saving:3237,dieselLitres:9174,elec:3883,fuel:377},
  hospital:{cost:60984,waste:8731,saving:5607,dieselLitres:24761,elec:5889,fuel:847},
  mall:{cost:29763,waste:4257,saving:2709,dieselLitres:6789,elec:3287,fuel:313},
};
const PAT=[.86,.89,.84,.94,1.06,.98,.93,1.08,1.01,.95,1.1,.99,.92,1.04];
Object.values(FACILITIES).forEach(f=>{f.elec=PAT.map(p=>Math.round(f.elec*p));f.fuel=PAT.map(p=>Math.round(f.fuel*p));});
let CUSTOM=objArr(readJson(LS,"rt-facilities-v1")).filter(f=>typeof f.id==="string");
let DELFAC=strArr(readJson(LS,"rt-deleted-facilities-v1"));
const saveFac=()=>{try{LS.setItem("rt-facilities-v1",JSON.stringify(CUSTOM));
  LS.setItem("rt-active-facilities-v1",JSON.stringify(S.activeFacs));
  LS.setItem("rt-active-facility-v1",S.activeFacs[0]);LS.setItem("rt-deleted-facilities-v1",JSON.stringify(DELFAC));}catch(e){}};
const facSet=(id)=>FACILITIES[id]||FACILITIES[(CUSTOM.find(f=>f.id===id)||{}).type]||FACILITIES.factory;
let SCEN_BONUS=0;
const facData=()=>{const ds=S.activeFacs.map(facSet).filter(Boolean);
  if(!ds.length)return{cost:0,waste:0,saving:SCEN_BONUS,savingYtd:SCEN_BONUS,dieselLitres:0,elec:[],fuel:[]};
  const sum=k=>ds.reduce((a,d)=>a+num(d[k]),0),
  arr=k=>ds[0][k].map((_,i)=>ds.reduce((a,d)=>a+num(d[k][i]),0));
  return{cost:sum("cost"),waste:sum("waste"),saving:sum("saving")+SCEN_BONUS,
    savingYtd:sum("saving")*11+SCEN_BONUS,dieselLitres:sum("dieselLitres"),elec:arr("elec"),fuel:arr("fuel")};};
const FAC_NAMES={factory:{ar:"مصنع الوفاء للبلاستيك – سحاب",en:"Al-Wafa Plastics Factory – Sahab"},
  hotel:{ar:"فندق البحر الميت",en:"Dead Sea Hotel"},
  hospital:{ar:"مستشفى الشفاء",en:"Al-Shifa Hospital"},
  mall:{ar:"مول العاصمة",en:"Capital Mall"}};
const oneFacName=(id)=>{const c=CUSTOM.find(f=>f.id===id);return c?c.name:(FAC_NAMES[id]?nm(FAC_NAMES[id]):t(id));};
const facName=()=>S.activeFacs.map(oneFacName).join(" + ");
const facTypeLabel=(f)=>FACILITIES[f.type]?t(f.type):(f.type||"—");
const allFacs=()=>[...Object.keys(FACILITIES).filter(k=>!DELFAC.includes(k)).map(k=>({id:k,name:nm(FAC_NAMES[k]),type:k})),...CUSTOM];
const MON_NAMES=[{ar:"استهلاك الكهرباء",en:"Electricity use"},{ar:"مستوى خزان السولار",en:"Diesel tank level"},{ar:"ساعات تشغيل المولد",en:"Generator running hours"}];
const MON_UNITS=["kWh","%","h"];
const MON_SEED={factory:[[5247,5500],[62,25],[12483,16000]],hotel:[[4143,4400],[71,25],[8227,12000]],hospital:[[6093,6400],[58,30],[15917,18000]],mall:[[3547,3800],[77,25],[5407,9000]]};
let MON=readJson(LS,"rt-monitored-v1");
if(!isObj(MON))MON=Object.fromEntries(Object.entries(MON_SEED).map(([k,vals])=>[k,vals.map((v,i)=>({id:k+"-m"+i,name:MON_NAMES[i],unit:MON_UNITS[i],value:v[0],threshold:v[1]}))]));
else for(const k of Object.keys(MON))MON[k]=objArr(MON[k]);
const monItems=(id)=>objArr(MON[id]);
const saveMon=()=>{try{LS.setItem("rt-monitored-v1",JSON.stringify(MON));}catch(e){}};
const BRANCHES = [
  {id:"sahab",name:{ar:"سحاب (الرئيسي)",en:"Sahab (Main)"},waste:5.9,cost:21483,lat:31.8700,lng:36.0000,label:[16,26,"start"]},
  {id:"zarqa",name:{ar:"الزرقاء الصناعية",en:"Zarqa Industrial"},waste:6.4,cost:12417,lat:32.0728,lng:36.0880,label:[16,-14,"start"]},
  {id:"irbid",name:{ar:"الحسن الصناعية – إربد",en:"Al-Hassan Industrial – Irbid"},waste:3.8,cost:8613,lat:32.5556,lng:35.8500,label:[14,-10,"start"]},
  {id:"aqaba",name:{ar:"العقبة",en:"Aqaba"},waste:5.6,cost:9117,lat:29.5321,lng:35.0063,label:[14,4,"start"]},
];
let ALERTS = [
  {id:1,sev:"urgent",title:{ar:"الخزان الفرعي نزل 40 لتر الساعة 2 الفجر والمولد طافي. احتمال تسريب أو سحب غير مصرّح فيه",en:"Secondary tank dropped 40 litres at 2 AM with the generator off. Possible leak or unauthorised draw"},asset:{ar:"خزان السولار الفرعي",en:"Secondary diesel tank"},cost:843,status:"open",owner:"tech",cause:{ar:"انخفاض ليلي دون أي تشغيل مولد أو تعبئة مسجلة.",en:"Night drop with no generator run or logged refill."},action:{ar:"فحص الخزان والأنابيب ومراجعة كاميرات الساحة فوراً.",en:"Inspect tank and piping and review yard cameras now."}},
  {id:2,sev:"urgent",title:{ar:"ذروة كهرباء أعلى من المتوقع بـ 23%",en:"Electricity peak 23% above expected"},asset:{ar:"العداد الرئيسي",en:"Main meter"},cost:613,status:"open",owner:"manager",cause:{ar:"تكييف وإنتاج معاً وقت الذروة.",en:"HVAC + production at peak."},action:{ar:"إزاحة التكييف عن الذروة.",en:"Shift HVAC off peak."}},
  {id:3,sev:"medium",title:{ar:"المكيفات بالقسم الإداري شغّالة يوم الجمعة",en:"Admin section AC running on Friday"},asset:{ar:"القسم الإداري",en:"Admin section"},cost:187,status:"assigned",owner:"tech",cause:{ar:"استهلاك تكييف كامل بيوم عطلة دون دوام.",en:"Full AC consumption on a day off."},action:{ar:"جدولة إطفاء تلقائي أيام الجمعة والعطل.",en:"Schedule automatic switch-off on Fridays and holidays."}},
  {id:4,sev:"medium",title:{ar:"مولد 2 بيحرق سولار زيادة 18%",en:"Generator 2 burning 18% extra diesel"},asset:{ar:"مولد 2",en:"Generator 2"},cost:397,status:"open",owner:"tech",cause:{ar:"فلتر وقود مسكّر على الأغلب.",en:"Most likely a clogged fuel filter."},action:{ar:"صيانة وتبديل فلاتر الوقود.",en:"Maintenance and fuel filter replacement."}},
  {id:5,sev:"low",title:{ar:"سيارة التوزيع 7 بتصرف 11.4 لتر/100كم، والطبيعي 8. فحص الإطارات أو أسلوب السواقة",en:"Delivery vehicle 7 uses 11.4 L/100km vs a normal 8. Check tyres or driving style"},asset:{ar:"سيارة التوزيع 7",en:"Delivery vehicle 7"},cost:97,status:"open",owner:"manager",cause:{ar:"استهلاك أعلى من باقي سيارات نفس المسار.",en:"Higher than other vehicles on the same route."},action:{ar:"فحص ضغط الإطارات ونمط القيادة.",en:"Check tyre pressure and driving pattern."}},
  {id:6,sev:"low",title:{ar:"إضاءة تعمل خارج أوقات الدوام",en:"Lighting on outside working hours"},asset:{ar:"المبنى الإداري",en:"Admin building"},cost:143,status:"assigned",owner:"manager",cause:{ar:"استهلاك ليلي ثابت منذ 5 أيام.",en:"Steady night consumption for 5 days."},action:{ar:"تفعيل مؤقت إطفاء تلقائي.",en:"Enable automatic switch-off timer."}},
  {id:7,sev:"medium",title:{ar:"أداء نظام شمسي أقل من المتوقع",en:"Solar system underperforming"},asset:{ar:"ألواح السطح",en:"Rooftop panels"},cost:263,status:"open",owner:"tech",cause:{ar:"إنتاج أقل بـ 12% من المتوقع.",en:"Output 12% below expected."},action:{ar:"تنظيف الألواح وفحص الإنفرتر.",en:"Clean panels and inspect the inverter."}},
];
const TANKS=[{n:{ar:"خزان السولار الرئيسي – 10,000 لتر",en:"Main diesel tank – 10,000 L"},pct:62,days:9},{n:{ar:"خزان السولار الفرعي",en:"Secondary diesel tank"},pct:18,days:3},{n:{ar:"خزان سولار المولدات",en:"Generator diesel tank"},pct:84,days:14}];
const GENS=[{n:{ar:"مولد كاتربيلر 500 kVA",en:"Caterpillar generator 500 kVA"},h:12483,svc:{ar:"بعد 3 أسابيع",en:"In 3 weeks"}},{n:{ar:"مولد 2",en:"Generator 2"},h:15917,svc:{ar:"هذا الأسبوع",en:"This week"}}];
const FLEET=[{n:{ar:"سيارة التوزيع 3",en:"Delivery vehicle 3"},v:"8.1 L/100km"},{n:{ar:"سيارة التوزيع 7",en:"Delivery vehicle 7"},v:"11.4 L/100km"},{n:{ar:"سيارة التوزيع 12",en:"Delivery vehicle 12"},v:"7.6 L/100km"}];
const RECS=[
  {id:1,t:{ar:"تشغيل الأفران بعد الساعة 5 مساءً",en:"Run ovens after 5 pm"},save:1243,
   why:{ar:"تعرفة الذروة أغلى، فنفس الإنتاج بيكلف أقل بعد الذروة.",en:"Peak tariff costs more, so the same production is cheaper after peak."}},
  {id:2,t:{ar:"حساسات خزانات وتنبيه نفاد",en:"Tank sensors & run-out alerts"},save:987,
   why:{ar:"النفاد المفاجئ بيوقف خط الإنتاج، والتنبيه المبكر بيمنع التوقف.",en:"Sudden run-out stops the production line; early alerts prevent it."}},
  {id:3,t:{ar:"صيانة مولد 2 واستبدال الفلاتر",en:"Generator 2 service & filters"},save:640,
   why:{ar:"الفلتر المسكّر بيرفع حرق السولار 18%، والصيانة بترجعه للطبيعي.",en:"A clogged filter raises diesel burn 18%; servicing restores normal use."}},
  {id:4,t:{ar:"مؤقتات إضاءة وتكييف ذكية",en:"Smart lighting & HVAC timers"},save:523,
   why:{ar:"المكيفات والإضاءة بيضلوا شغالين بالعطل وبرا الدوام بدون فايدة.",en:"AC and lighting keep running on holidays and after hours for nothing."}},
];
const AUDIT=[
  {t:{ar:"تعيين تنبيه الخزان للفني",en:"Tank alert assigned to technician"},when:"09:12"},
  {t:{ar:"إغلاق تنبيه الإضاءة",en:"Lighting alert resolved"},when:"08:47"},
  {t:{ar:"تحديث إشعارات واتساب",en:"WhatsApp settings updated"},when:"08:15"},
];

const DEV_TYPES=["meter","tank","temp","diesel","gps"];
const DEVICES=[
  {id:"dev-1",fac:"factory",name:{ar:"عداد الكهرباء الرئيسي",en:"Main electricity meter"},serial:"EM-1042",type:"meter",loc:{ar:"مصنع الوفاء للبلاستيك — سحاب (الرئيسي)",en:"Al-Wafa Plastics Factory — Sahab (Main)"},status:"online",reading:"5,250",unit:"kWh",mins:2,battery:null,signal:-62,hist:[4980,5050,5120,5190,5250,5210,5250],note:{ar:"قراءات مستقرة، معايرة سنوية مستحقة بعد شهرين.",en:"Stable readings; annual calibration due in two months."}},
  {id:"dev-2",fac:"hotel",name:{ar:"عداد تكييف الفندق",en:"Hotel HVAC meter"},serial:"EM-2218",type:"meter",loc:{ar:"فندق البحر الميت — سحاب (الرئيسي)",en:"Dead Sea Hotel — Sahab (Main)"},status:"online",reading:"1,840",unit:"kWh",mins:4,battery:null,signal:-68,hist:[1710,1765,1802,1788,1831,1840],note:{ar:"ذروة التكييف ضمن الحد المعتاد.",en:"HVAC peak within the usual range."}},
  {id:"dev-3",fac:"factory",name:{ar:"حساس مستوى الخزان الرئيسي",en:"Main tank level sensor"},serial:"TL-3301",type:"tank",loc:{ar:"مصنع الوفاء للبلاستيك — سحاب (الرئيسي)",en:"Al-Wafa Plastics Factory — Sahab (Main)"},status:"online",reading:"62",unit:"%",mins:3,battery:78,signal:-64,hist:[68,67,66,65,64,63,62],note:{ar:"انخفاض تدريجي طبيعي مع تشغيل المولدات.",en:"Gradual normal drop while generators run."}},
  {id:"dev-4",fac:"factory",name:{ar:"حساس مستوى الخزان الفرعي",en:"Secondary tank level sensor"},serial:"TL-3302",type:"tank",loc:{ar:"مصنع الوفاء للبلاستيك — الزرقاء الصناعية",en:"Al-Wafa Plastics Factory — Zarqa Industrial"},status:"intermittent",reading:"18",unit:"%",mins:47,battery:16,signal:-86,hist:[31,28,25,22,20,18],note:{ar:"إشارة ضعيفة وبطارية منخفضة — يلزم تبديل البطارية وفحص الهوائي.",en:"Weak signal and low battery — replace battery and check antenna."}},
  {id:"dev-5",fac:"factory",name:{ar:"حساس حرارة غرفة المولدات",en:"Generator room temperature sensor"},serial:"TH-1180",type:"temp",loc:{ar:"مصنع الوفاء للبلاستيك — سحاب (الرئيسي)",en:"Al-Wafa Plastics Factory — Sahab (Main)"},status:"online",reading:"41.2",unit:"°C",mins:5,battery:64,signal:-70,hist:[38.4,39.1,40.2,41.8,41.2,40.6],note:{ar:"الحرارة مرتفعة قليلاً وقت تشغيل مولد 2.",en:"Slightly warm while Generator 2 runs."}},
  {id:"dev-6",fac:"factory",name:{ar:"عداد ديزل مولد 2",en:"Generator 2 diesel meter"},serial:"DM-0774",type:"diesel",loc:{ar:"مصنع الوفاء للبلاستيك — الحسن الصناعية – إربد",en:"Al-Wafa Plastics Factory — Al-Hassan Industrial – Irbid"},status:"intermittent",reading:"38.6",unit:"L/h",mins:32,battery:null,signal:-82,hist:[34.1,35.8,37.2,38.9,38.6,37.9],note:{ar:"قراءات متقطعة واستهلاك أعلى من المعتاد.",en:"Intermittent readings and above-normal consumption."}},
  {id:"dev-7",fac:"factory",name:{ar:"GPS مركبة 7",en:"Vehicle 7 GPS"},serial:"GPS-0707",type:"gps",loc:{ar:"الأسطول — الزرقاء الصناعية",en:"Fleet — Zarqa Industrial"},status:"online",reading:"0",unit:"km/h",mins:6,battery:52,signal:-66,hist:[38,44,31,18,6,0],note:{ar:"المركبة متوقفة في ساحة الفرع.",en:"Vehicle parked in the branch yard."}},
  {id:"dev-8",fac:"factory",name:{ar:"GPS مركبة 12",en:"Vehicle 12 GPS"},serial:"GPS-1212",type:"gps",loc:{ar:"الأسطول — العقبة",en:"Fleet — Aqaba"},status:"online",reading:"42",unit:"km/h",mins:1,battery:81,signal:-60,hist:[25,36,48,44,39,42],note:{ar:"على المسار المعتاد باتجاه العقبة.",en:"On the usual route toward Aqaba."}},
  {id:"dev-9",fac:"hospital",name:{ar:"عداد كهرباء المستشفى",en:"Hospital electricity meter"},serial:"EM-3090",type:"meter",loc:{ar:"مستشفى الشفاء — سحاب (الرئيسي)",en:"Al-Shifa Hospital — Sahab (Main)"},status:"offline",reading:"6,100",unit:"kWh",mins:360,battery:null,signal:-97,hist:[5880,5940,6010,6060,6100,6100],note:{ar:"منقطع منذ 6 ساعات — فحص التغذية ووصلة الاتصال.",en:"Offline for 6 hours — check power and the comms link."}},
  {id:"dev-10",fac:"hotel",name:{ar:"حساس مستوى خزان الفندق",en:"Hotel tank level sensor"},serial:"TL-4410",type:"tank",loc:{ar:"فندق البحر الميت — سحاب (الرئيسي)",en:"Dead Sea Hotel — Sahab (Main)"},status:"online",reading:"71",unit:"%",mins:8,battery:69,signal:-72,hist:[76,75,74,73,72,71],note:{ar:"المستوى آمن ولا حاجة لتعبئة قريبة.",en:"Level is safe; no refill needed soon."}},
  {id:"dev-11",fac:"mall",name:{ar:"حساس حرارة مخزن المول",en:"Mall store temperature sensor"},serial:"TH-5521",type:"temp",loc:{ar:"مول العاصمة — سحاب (الرئيسي)",en:"Capital Mall — Sahab (Main)"},status:"intermittent",reading:"27.8",unit:"°C",mins:58,battery:19,signal:-88,hist:[24.9,25.6,26.4,27.1,27.8],note:{ar:"بطارية منخفضة وقراءات متباعدة.",en:"Low battery and sparse readings."}},
  {id:"dev-12",fac:"hospital",name:{ar:"حساس مستوى خزان المستشفى",en:"Hospital tank level sensor"},serial:"TL-6093",type:"tank",loc:{ar:"مستشفى الشفاء — الحسن الصناعية – إربد",en:"Al-Shifa Hospital — Al-Hassan Industrial – Irbid"},status:"offline",reading:"44",unit:"%",mins:1560,battery:9,signal:-101,hist:[58,55,52,49,46,44],note:{ar:"منقطع منذ أكثر من يوم والبطارية شبه فارغة — زيارة ميدانية عاجلة.",en:"Offline over a day with a near-empty battery — urgent site visit."}},
];

const locObj=(v,fb)=>typeof v==="string"?{ar:v,en:v}:isObj(v)&&typeof v.ar==="string"?{ar:v.ar,en:typeof v.en==="string"?v.en:v.ar}:{ar:fb,en:fb};
let CUSTOM_DEVICES=objArr(readJson(LS,"rt-devices-v1")).map(d=>({...d,name:locObj(d.name,"جهاز"),loc:locObj(d.loc,"—"),hist:Array.isArray(d.hist)?d.hist.filter(x=>isFinite(+x)):[]}));
let DELDEV=strArr(readJson(LS,"rt-deleted-devices-v1"));
const DEV_CONN=["http","mqtt","modbus_gateway","manual"];
const LIVE={readings:{},ok:null,at:0};
const DEMO_IDS=new Set(DEVICES.map(d=>d.id));
const isDemoDevice=(d)=>!!d&&DEMO_IDS.has(d.id);
const deviceInterval=(d)=>{const v=parseFloat(d&&(d.intervalMinutes!=null?d.intervalMinutes:d.interval));
  return isFinite(v)&&v>0?v:5;};
const deviceScale=(d)=>{const v=parseFloat(d&&d.scaleFactor);
  return isFinite(v)&&v!==0?v:1;};
const fmtReadingVal=(v)=>isFinite(+v)
  ?(+v).toLocaleString("en-US",{maximumFractionDigits:2}):"—";
const getAdminKey=()=>{try{return SS.getItem("rt-admin-key")||"";}catch(e){return "";}};
const setAdminKey=(k)=>{try{if(k)SS.setItem("rt-admin-key",k);
  else SS.removeItem("rt-admin-key");}catch(e){}};
const statusFromAge=(ageMin,interval)=>ageMin<interval*2?"online"
  :ageMin<interval*6?"intermittent":"offline";
const tsMs=(v)=>{if(v==null||v==="")return null;
  if(typeof v==="number"||/^\d+(\.\d+)?$/.test(String(v).trim())){
    const n=+v;if(!isFinite(n)||n<=0)return null;
    return n<1e12?n*1000:n;}
  const ms=Date.parse(v);return isFinite(ms)?ms:null;};
function mergeLiveDevice(d){
  const demo=isDemoDevice(d);
  const base={...d,demo,real:!demo};
  if(demo)return base;
  const live=LIVE.readings[d.id]||(d.deviceId?LIVE.readings[d.deviceId]:null);
  const interval=deviceInterval(d);
  if(live&&live.ts){
    const ageMin=Math.max(0,(Date.now()-live.ts)/60000);
    return{...base,reading:fmtReadingVal(live.value),
      battery:live.battery!=null?live.battery:d.battery,
      signal:live.signal!=null?live.signal:(d.signal!=null?d.signal:null),
      mins:Math.round(ageMin),status:statusFromAge(ageMin,interval),
      lastReadingAt:live.ts};
  }
  const last=tsMs(d.lastReadingAt);
  if(last){
    const ageMin=Math.max(0,(Date.now()-last)/60000);
    return{...base,mins:Math.round(ageMin),
      status:statusFromAge(ageMin,interval)};
  }
  if(d.connection||d.real||d.createdAt||d.deviceId)
    return{...base,status:"offline",mins:null,reading:d.reading||"—"};
  return base;
}
const allDevices=()=>[...DEVICES.filter(d=>!DELDEV.includes(d.id)),...CUSTOM_DEVICES]
  .map(d=>{const m=mergeLiveDevice(d);
    return m.fac&&FACILITIES[m.fac]&&!S.activeFacs.includes(m.fac)
      ?{...m,status:"offline",inactiveFac:true}:m;});
const saveDevices=()=>{try{LS.setItem("rt-devices-v1",JSON.stringify(CUSTOM_DEVICES));
  LS.setItem("rt-deleted-devices-v1",JSON.stringify(DELDEV));}catch(e){}};
const currentAssets=()=>[...TANKS,...GENS,...FLEET]
  .map(x=>({id:x.n.ar,name:x.n}));
const alertedReadings=new Set();
function checkRangeAlert(d,reading){
  const min=d.minValue!=null?parseFloat(d.minValue):null;
  const max=d.maxValue!=null?parseFloat(d.maxValue):null;
  const value=reading.value;
  const below=min!=null&&isFinite(min)&&value<min;
  const above=max!=null&&isFinite(max)&&value>max;
  if(!below&&!above){
    for(let i=ALERTS.length-1;i>=0;i--)
      if(ALERTS[i].deviceId===d.id&&ALERTS[i].liveDir&&ALERTS[i].status==="resolved")
        ALERTS.splice(i,1);
    return;
  }
  const key=d.id+"|"+reading.ts+"|"+reading.value;
  if(alertedReadings.has(key))return;
  alertedReadings.add(key);
  const dir=above?"above":"below";
  const valTxt=fmtReadingVal(value)+" "+(d.unit||"");
  const limTxt=fmtReadingVal(above?max:min)+" "+(d.unit||"");
  const asset=d.linkedAsset&&d.linkedAsset.ar?d.linkedAsset:d.name;
  const existingRange=ALERTS.find(a=>a.deviceId===d.id&&a.liveDir===dir);
  if(existingRange){
    if(existingRange.status!=="resolved"){
      existingRange.sev=above?"urgent":"medium";
      existingRange.title={ar:"قراءة "+d.name.ar+" خارج الحدود: "+valTxt+" (الحد "+(above?"الأعلى":"الأدنى")+" "+limTxt+")",
        en:d.name.en+" reading out of range: "+valTxt+" ("+(above?"maximum":"minimum")+" "+limTxt+")"};
    }
    return;
  }
  ALERTS.unshift({
    id:"live-"+d.id+"-"+dir,sev:above?"urgent":"medium",
    title:{ar:"قراءة "+d.name.ar+" خارج الحدود: "+valTxt+" (الحد "+(above?"الأعلى":"الأدنى")+" "+limTxt+")",
      en:d.name.en+" reading out of range: "+valTxt+" ("+(above?"maximum":"minimum")+" "+limTxt+")"},
    asset:{ar:asset.ar,en:asset.en||asset.ar},cost:0,status:"open",owner:"manager",
    employeeId:null,deviceId:d.id,liveDir:dir,
    cause:{ar:"وصلت قراءة حية من الجهاز خارج الحدود المضبوطة له.",
      en:"A live reading arrived outside the limits set for this device."},
    action:{ar:"فحص الجهاز والأصل المرتبط والتأكد إن القراءة صحيحة.",
      en:"Inspect the device and its linked asset and verify the reading."}});
}
function dedupeDemoAlerts(){
  const seen=new Set();
  for(let i=ALERTS.length-1;i>=0;i--){
    const a=ALERTS[i];
    const key=a.deviceId&&(a.liveKind||a.liveDir)
      ?"dev:"+(a.liveKind||("range-"+a.liveDir))+":"+a.deviceId
      :alertSignature(a);
    if(seen.has(key))ALERTS.splice(i,1);
    else seen.add(key);
  }
}
function syncDeviceAlerts(){
  dedupeDemoAlerts();
  let added=0;
  allDevices().forEach(d=>{
    if(d.inactiveFac)return;
    const v=parseFloat(String(d.reading==null?"":d.reading).replace(/,/g,""));
    const conds=[];
    if((d.type==="tank"||d.unit==="%")&&isFinite(v)&&v<40)
      conds.push({kind:"tanklow",sev:v<25?"urgent":"medium",
        title:{ar:"مستوى "+d.name.ar+" نزل لـ"+Math.round(v)+"% — قرب يخلص السولار",
          en:d.name.en+" level dropped to "+Math.round(v)+"% — diesel running low"},
        cause:{ar:"مستوى الخزان من آخر قراءة مسجلة للجهاز.",en:"Tank level from the device's last recorded reading."},
        action:{ar:"اطلب تعبئة قبل ما يوقف التشغيل.",en:"Order a refill before running stops."}});
    if(d.battery!=null&&isFinite(+d.battery)&&+d.battery<=20)
      conds.push({kind:"battery",sev:+d.battery<=10?"urgent":"medium",
        title:{ar:"بطارية "+d.name.ar+" منخفضة: "+Math.round(+d.battery)+"% — بدّلها قبل ما ينقطع",
          en:d.name.en+" battery low: "+Math.round(+d.battery)+"% — replace it before it disconnects"},
        cause:{ar:"بطارية الجهاز قربت تخلص، وبعدها بتوقف القراءات.",en:"The device battery is nearly empty; readings will stop after it."},
        action:{ar:"بدّل البطارية وافحص الجهاز بالموقع.",en:"Replace the battery and inspect the device on site."}});
    if(d.status==="offline")
      conds.push({kind:"offline",sev:"medium",
        title:{ar:"الجهاز "+d.name.ar+" منقطع"+(d.mins!=null?" — آخر اتصال "+agoLabel(d.mins):" — ما وصلت منه أي قراءة بعد"),
          en:"Device "+d.name.en+" is disconnected"+(d.mins!=null?" — last contact "+agoLabel(d.mins):" — no reading received yet")},
        cause:{ar:"الحالة محسوبة من آخر اتصال وفترة الإرسال المضبوطة للجهاز.",en:"Status is calculated from last contact and the device send interval."},
        action:{ar:"شيّك كهرباء الجهاز والشبكة ومفتاح الربط.",en:"Check device power, network and connection key."}});
    ["tanklow","battery","offline"].forEach(kind=>{
      if(conds.some(c=>c.kind===kind))return;
      for(let i=ALERTS.length-1;i>=0;i--)
        if(ALERTS[i].deviceId===d.id&&ALERTS[i].liveKind===kind&&ALERTS[i].status==="resolved")
          ALERTS.splice(i,1);
    });
    conds.forEach(c=>{
      const existing=ALERTS.find(a=>a.deviceId===d.id&&a.liveKind===c.kind);
      if(existing){
        if(existing.status!=="resolved"){
          existing.title=c.title;existing.sev=c.sev;
          existing.cause=c.cause;existing.action=c.action;
        }
        return;
      }
      ALERTS.unshift({id:"dev-"+c.kind+"-"+d.id,sev:c.sev,title:c.title,
        asset:d.linkedAsset&&d.linkedAsset.ar?d.linkedAsset:d.name,
        cost:0,status:"open",owner:"manager",employeeId:null,
        deviceId:d.id,liveKind:c.kind,cause:c.cause,action:c.action});
      added++;
    });
  });
  return added;
}
const normReading=(r)=>{
  if(!r||typeof r!=="object")return null;
  const deviceId=r.deviceId!=null?r.deviceId:r.device_id!=null?r.device_id
    :r.device!=null?r.device:r.id;
  const rawVal=r.value!=null?r.value:r.reading!=null?r.reading:r.val;
  const value=parseFloat(rawVal);
  if(deviceId==null||!isFinite(value))return null;
  const bat=r.battery!=null?parseFloat(r.battery)
    :r.batteryLevel!=null?parseFloat(r.batteryLevel):NaN;
  const sig=r.signal!=null?parseFloat(r.signal)
    :r.rssi!=null?parseFloat(r.rssi)
    :r.signalStrength!=null?parseFloat(r.signalStrength):NaN;
  const ts=tsMs(r.ts!=null?r.ts:r.timestamp!=null?r.timestamp
    :r.createdAt!=null?r.createdAt:r.created_at!=null?r.created_at
    :r.recordedAt!=null?r.recordedAt:r.recorded_at!=null?r.recorded_at
    :r.time!=null?r.time:r.at);
  return{deviceId:String(deviceId),value,
    battery:isFinite(bat)?bat:null,signal:isFinite(sig)?sig:null,
    ts:ts||Date.now()};
};
const readingsList=(json)=>{
  if(Array.isArray(json))return json;
  if(!json||typeof json!=="object")return null;
  for(const k of["readings","data","items","latest","results"])
    if(Array.isArray(json[k]))return json[k];
  if(json.latest&&typeof json.latest==="object")
    return Object.entries(json.latest).map(([id,v])=>
      v&&typeof v==="object"?{deviceId:id,...v}:null).filter(Boolean);
  if(json.reading&&typeof json.reading==="object")return[json.reading];
  return null;
};
async function apiFetch(path,opts){
  const o=opts||{};
  const headers={Accept:"application/json",...(o.headers||{})};
  const key=getAdminKey();
  if(key&&!headers["x-admin-key"])headers["x-admin-key"]=key;
  let ctrl=null,timer=null;
  if(typeof AbortController!=="undefined"){
    ctrl=new AbortController();
    timer=setTimeout(()=>ctrl.abort(),8000);
  }
  try{
    const res=await fetch(path,{...o,headers,
      signal:ctrl?ctrl.signal:undefined});
    let json=null;
    try{json=await res.json();}catch(e){json=null;}
    return{res,json};
  }finally{if(timer)clearTimeout(timer);}
}
function syncServerDevices(list){
  if(!Array.isArray(list))return false;
  let changed=false;
  list.forEach(sd=>{
    if(!sd||sd.id==null)return;
    const id=String(sd.id);
    const linked=currentAssets().find(a=>a.id===sd.asset_id)||null;
    const fields={deviceId:id,real:true,
      connection:DEV_CONN.includes(sd.connection)?sd.connection:"http",
      intervalMinutes:deviceInterval({intervalMinutes:sd.interval_min}),
      minValue:sd.min_value!=null?parseFloat(sd.min_value):null,
      maxValue:sd.max_value!=null?parseFloat(sd.max_value):null,
      scaleFactor:sd.multiplier!=null?parseFloat(sd.multiplier)||1:1,
      linkedAsset:linked?linked.name:null,
      asset:sd.asset_id||null};
    const ex=CUSTOM_DEVICES.find(d=>d.id===id||d.deviceId===id||
      (sd.serial&&d.serial&&normText(d.serial)===normText(sd.serial)))||
      CUSTOM_DEVICES.find(d=>sd.name&&d.type===sd.type&&
        normText(d.name)===normText(sd.name));
    if(ex){
      const before=JSON.stringify([ex.connection,ex.intervalMinutes,ex.minValue,ex.maxValue,ex.scaleFactor,ex.real]);
      Object.assign(ex,fields);
      if(JSON.stringify([ex.connection,ex.intervalMinutes,ex.minValue,ex.maxValue,ex.scaleFactor,ex.real])!==before)changed=true;
      return;
    }
    const facAr=FAC_NAMES[sd.facility]?FAC_NAMES[sd.facility].ar:(sd.facility||"—");
    const facEn=FAC_NAMES[sd.facility]?FAC_NAMES[sd.facility].en:(sd.facility||"—");
    const br=BRANCHES.find(b=>b.id===sd.branch);
    CUSTOM_DEVICES.push({id,...fields,fac:sd.facility||null,
      name:{ar:String(sd.name||id),en:String(sd.name||id)},
      serial:String(sd.serial||id),type:DEV_TYPES.includes(sd.type)?sd.type:"meter",
      loc:{ar:facAr+(br?" — "+br.name.ar:""),en:facEn+(br?" — "+br.name.en:"")},
      status:"offline",reading:"—",unit:sd.unit||"",mins:null,
      battery:null,signal:null,hist:[],
      createdAt:tsMs(sd.created_at)||Date.now(),
      lastReadingAt:null,lastReadingTs:null,
      note:{ar:"جهاز حقيقي مسجل على الخادم — بانتظار أول قراءة منه.",
        en:"Real device registered on the server — awaiting its first reading."}});
    changed=true;
  });
  return changed;
}
async function fetchLiveReadings(){
  try{
    const{res,json}=await apiFetch("/api/readings");
    if(!res.ok||!json||json.ok===false)throw new Error("readings");
    const list=readingsList(json);
    if(!list)throw new Error("readings-shape");
    const latest={};
    list.map(normReading).filter(Boolean).forEach(r=>{
      if(!latest[r.deviceId]||r.ts>=latest[r.deviceId].ts)
        latest[r.deviceId]=r;});
    LIVE.readings=latest;LIVE.ok=true;LIVE.at=Date.now();
    let changed=syncServerDevices(json.devices);
    CUSTOM_DEVICES.forEach(d=>{
      const r=latest[d.id]||(d.deviceId?latest[d.deviceId]:null);
      if(!r)return;
      checkRangeAlert(d,r);
      if(d.lastReadingTs!==r.ts){
        d.lastReadingTs=r.ts;d.lastReadingAt=r.ts;
        d.reading=fmtReadingVal(r.value);
        if(r.battery!=null)d.battery=r.battery;
        if(r.signal!=null)d.signal=r.signal;
        const scaled=r.value;
        d.hist=[...(Array.isArray(d.hist)?d.hist:[]),scaled].slice(-24);
        changed=true;
      }
    });
    if(syncDeviceAlerts())changed=true;
    if(changed)saveDevices();
    return true;
  }catch(e){LIVE.ok=false;LIVE.at=Date.now();return false;}
}
async function fetchDeviceHistory(d){
  try{
    const id=encodeURIComponent(d.deviceId||d.id);
    const{res,json}=await apiFetch("/api/readings?deviceId="+id);
    if(!res.ok||!json||json.ok===false)return null;
    const list=readingsList(json);
    if(!list)return null;
    const vals=list.map(normReading).filter(Boolean)
      .sort((a,b)=>a.ts-b.ts).slice(-24)
      .map(r=>r.value);
    return vals.length?vals:null;
  }catch(e){return null;}
}
async function createDeviceRemote(payload){
  const{res,json}=await apiFetch("/api/devices",{method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(payload)});
  if(!res.ok||!json||json.ok===false)throw new Error("devices");
  const dev=json.device&&typeof json.device==="object"?json.device:{};
  const deviceId=json.deviceId||json.id||dev.id||dev.deviceId||null;
  const deviceKey=json.deviceKey||json.apiKey||json.key||json.token
    ||dev.deviceKey||dev.apiKey||dev.key||dev.token||null;
  if(!deviceId)throw new Error("devices-id");
  return{deviceId:String(deviceId),
    deviceKey:deviceKey?String(deviceKey):null};
}
async function deleteDeviceRemote(id){
  try{
    const q=encodeURIComponent(id);
    const{res}=await apiFetch("/api/devices?id="+q+"&deviceId="+q,
      {method:"DELETE",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({id,deviceId:id})});
    return res.ok;
  }catch(e){return false;}
}
async function copyText(text){
  const str=String(text==null?"":text);
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      await navigator.clipboard.writeText(str);return true;
    }
    throw new Error("clipboard");
  }catch(e){
    try{
      const ta=document.createElement("textarea");
      ta.value=str;ta.setAttribute("readonly","");
      ta.style.position="fixed";ta.style.opacity="0";
      document.body.appendChild(ta);
      ta.focus();ta.select();
      const ok=document.execCommand&&document.execCommand("copy");
      ta.remove();
      return!!ok;
    }catch(e2){return false;}
  }
}
const deviceCurl=(deviceId,deviceKey)=>
  "curl -X POST "+location.origin+"/api/readings"
  +" -H \"Content-Type: application/json\""
  +" -H \"x-device-key: "+(deviceKey||"DEVICE_KEY")+"\""
  +" -d '{\"deviceId\":\""+deviceId+"\",\"value\":123,"
  +"\"battery\":90,\"signal\":-70}'";

const EMP_TYPES=["maintenance","electrician","diesel","fleet","supervisor","other"];

const EMP_PAGE_OPTIONS=["tasks","overview","prices","alerts","assets","branches","reports","predictions"];
const TECH_PAGES=["tasks","alerts","assets","predictions"];
const TYPE_PAGES={
  maintenance:TECH_PAGES,electrician:TECH_PAGES,diesel:TECH_PAGES,
  fleet:["tasks","assets","prices","alerts"],
  supervisor:["tasks","overview","branches","alerts","reports"],
  other:["tasks","overview"],
};
const defaultPages=(type)=>[...(TYPE_PAGES[type]||TYPE_PAGES.other)];
const cleanPages=(pages,type)=>{
  const list=Array.isArray(pages)?pages.filter(p=>EMP_PAGE_OPTIONS.includes(p)):defaultPages(type);
  return ["tasks",...[...new Set(list)].filter(p=>p!=="tasks")];
};
const empTypeLabel=(k)=>{const key=EMP_TYPES.includes(k)?k:"other";return t("type"+key.charAt(0).toUpperCase()+key.slice(1));};
const SEED_EMPLOYEES=[
  {id:"emp-samer",name:{ar:"أبو محمد",en:"Abu Mohammad"},type:"diesel",specialty:{ar:"فني مولدات — 15 سنة خبرة",en:"Generator technician — 15 years experience"},branch:"sahab",phone:"0790000001",username:"tech1234",password:"1234",active:true},
  {id:"emp-layla",name:{ar:"ليلى حسن",en:"Layla Hassan"},type:"electrician",specialty:{ar:"مهندسة كهرباء — أحمال وذروة",en:"Electrical engineer — loads & peaks"},branch:"zarqa",phone:"0790000002",username:"layla1234",password:"1234",active:true},
  {id:"emp-omar",name:{ar:"عمر خليل",en:"Omar Khalil"},type:"maintenance",specialty:{ar:"فني سولار وخزانات — 9 سنوات خبرة",en:"Diesel & tank technician — 9 years experience"},branch:"irbid",phone:"0790000003",username:"omar1234",password:"1234",active:true},
  {id:"emp-khaled",name:{ar:"خالد منصور",en:"Khaled Mansour"},type:"fleet",specialty:{ar:"مسؤول أسطول التوزيع",en:"Delivery fleet officer"},branch:"aqaba",phone:"0790000004",username:"khaled1234",password:"1234",active:true},
];
const SEED_TASKS=[
  {id:"task-seed-1",title:{ar:"صيانة مولد 2 وفحص فلاتر الوقود",en:"Service Generator 2 and check fuel filters"},
   desc:{ar:"كفاءة منخفضة واستهلاك مرتفع.",en:"Low efficiency, high fuel use."},
   employeeId:"emp-samer",priority:"urgent",due:"2026-12-17",alertId:4,related:"",
   status:"open",createdBy:"manager",createdAt:"2026-12-15T08:00:00"},
  {id:"task-seed-2",title:{ar:"فحص الخزان الفرعي وطلب تعبئة",en:"Check secondary tank, order refill"},
   desc:{ar:"المستوى 18%.",en:"Level at 18%."},
   employeeId:"emp-samer",priority:"medium",due:"2026-12-16",alertId:3,related:"",
   status:"open",createdBy:"manager",createdAt:"2026-12-15T08:05:00"},
  {id:"task-seed-3",title:{ar:"مراجعة استهلاك مركبة 7",en:"Review Vehicle 7 consumption"},
   desc:{ar:"فحص الإطارات والقيادة.",en:"Check tyres and driving."},
   employeeId:"emp-khaled",priority:"low",due:"2026-12-19",alertId:5,related:"",
   status:"open",createdBy:"manager",createdAt:"2026-12-15T08:10:00"},
  {id:"task-seed-4",title:{ar:"تنظيف ألواح السطح الشمسية",en:"Clean rooftop solar panels"},
   desc:"",employeeId:"emp-samer",priority:"medium",due:"2026-12-14",alertId:null,related:"",
   status:"done",createdBy:"manager",createdAt:"2026-12-13T09:00:00",
   completionNote:"تم الانتهاء",completionComment:{ar:"تم التنظيف والفحص.",en:"Cleaned and checked."},
   completedBy:"emp-samer",completedAt:"2026-12-14T11:30:00"},
];
function loadWork(key,seed){
  const v=readJson(LS,key);
  if(Array.isArray(v))return objArr(v);
  return JSON.parse(JSON.stringify(seed));
}
let EMPLOYEES=loadWork("rt-employees-v1",SEED_EMPLOYEES);
function suggestUsername(name,excludeId){
  const raw=typeof name==="string"?name:((name&&name.en)||"");
  let base=raw.toLowerCase().replace(/[^a-z ]/g," ").trim().split(/\s+/)[0]||"emp";
  let candidate=base+"1234",n=2;
  const taken=(u)=>EMPLOYEES.some(e=>e.username===u&&e.id!==excludeId);
  while(taken(candidate)){candidate=base+(1234+n);n++;}
  return candidate;
}

EMPLOYEES.forEach(e=>{
  if(typeof e.name!=="string"&&!(isObj(e.name)&&typeof e.name.ar==="string"))e.name="موظف";
  if(typeof e.specialty!=="string"&&!(isObj(e.specialty)&&typeof e.specialty.ar==="string"))e.specialty="";
  if(typeof e.username!=="string")e.username="";
  if(!EMP_TYPES.includes(e.type))e.type="other";
  if(typeof e.phone!=="string")e.phone=e.phone==null?"":String(e.phone);
  const seed=SEED_EMPLOYEES.find(s=>s.id===e.id);
  if(seed){e.name=seed.name;e.specialty=seed.specialty;e.type=seed.type;
    if(!BRANCHES.some(b=>b.id===e.branch))e.branch=seed.branch;}
  if(!e.username)e.username=suggestUsername(e.name,e.id);
  if(!e.password)e.password="1234";
  if(e.active===undefined)e.active=true;
  e.pages=cleanPages(e.pages,e.type);
});
let TASKS=loadWork("rt-tasks-v1",SEED_TASKS);
function saveWork(){
  try{LS.setItem("rt-employees-v1",JSON.stringify(EMPLOYEES));
      LS.setItem("rt-tasks-v1",JSON.stringify(TASKS));}catch(e){}
}
saveWork();
const empById=(id)=>EMPLOYEES.find(e=>e.id===id)||null;
const empName=(e)=>!e?t("unassigned"):(typeof e.name==="string"?e.name:nm(e.name));
const taskText=(v)=>!v?"":(typeof v==="string"?v:nm(v));
const branchName=(id)=>{const b=BRANCHES.find(x=>x.id===id);return b?nm(b.name):id;};
function currentEmployee(){
  if(S.employee)return S.employee;
  if(!S.user)return null;
  return EMPLOYEES.find(e=>e.id===S.user.employeeId)
    ||EMPLOYEES.find(e=>normU(e.username)===normU(S.user.username))||null;
}
const usernameTaken=(u,excludeId)=>EMPLOYEES.some(e=>normU(e.username)===normU(u)&&e.id!==excludeId)
  ||(["admin1234","admin","manager1234"].includes(normU(u)));
function employeeLogin(username,password){
  const emp=EMPLOYEES.find(e=>normU(e.username)===normU(username));
  if(!emp)return null;
  if(emp.active===false)return {error:"deactivatedLogin"};
  if(normD(password)!==normD(emp.password||"1234"))return {error:"wrong"};
  return {emp};
}
function addEmployee(data){
  const username=normU(data.username||suggestUsername(data.name));
  const existing=EMPLOYEES.find(e=>normU(e.username)===username);
  if(existing)return existing;
  const type=EMP_TYPES.includes(data.type)?data.type:"other";
  const emp={id:"emp-"+Date.now().toString(36)+Math.floor(Math.random()*999),
    name:data.name,type,
    specialty:data.specialty||"",branch:data.branch||"sahab",phone:data.phone||"",
    username,
    password:normD(data.password)||"1234",active:true,
    pages:cleanPages(data.pages,type)};
  EMPLOYEES.push(emp);saveWork();return emp;
}
function updateEmployee(id,data){
  const emp=empById(id);if(!emp)return null;
  const type=EMP_TYPES.includes(data.type)?data.type:emp.type;
  emp.name=data.name;emp.type=type;
  emp.specialty=data.specialty||"";emp.branch=data.branch||emp.branch;
  emp.phone=data.phone||"";
  if(data.username&&!EMPLOYEES.some(e=>e.id!==id&&normU(e.username)===normU(data.username)))
    emp.username=normU(data.username);
  if(data.password)emp.password=normD(data.password);
  emp.pages=cleanPages(data.pages,type);
  saveWork();return emp;
}
function setEmployeeActive(id,active){
  const emp=empById(id);if(!emp)return null;
  emp.active=!!active;saveWork();return emp;
}
function deleteEmployee(id){
  EMPLOYEES=EMPLOYEES.filter(e=>e.id!==id);
  TASKS.forEach(tk=>{if(tk.employeeId===id&&tk.status!=="done")tk.employeeId=null;});
  saveWork();
}
const openTaskForAlert=(alertId)=>alertId==null?null:TASKS.find(x=>x.alertId===alertId&&x.status!=="done")||null;
function createTask(data){
  const alertById=new Map(ALERTS.map(a=>[a.id,a]));
  const candidate={title:data.title,desc:data.desc||"",employeeId:data.employeeId||null,
    priority:data.priority||"medium",due:data.due||"",alertId:data.alertId||null,
    related:data.related||"",status:"open"};
  const key=taskKeyOf(candidate,alertById);
  const open=TASKS.filter(x=>x.status!=="done"&&taskKeyOf(x,alertById)===key);
  if(open.length){
    const tk=open.slice().sort((a,b)=>timeOf(b)-timeOf(a))[0];
    const duplicate=tk.employeeId===candidate.employeeId;
    TASKS=TASKS.filter(x=>x===tk||!open.includes(x));
    if(data.title)tk.title=data.title;
    if(data.desc)tk.desc=data.desc;
    tk.employeeId=data.employeeId||tk.employeeId;
    if(data.priority)tk.priority=data.priority;
    if(data.due)tk.due=data.due;
    if(data.related)tk.related=data.related;
    if(data.alertId!=null)tk.alertId=data.alertId;
    tk.duplicate=duplicate;
    tk.transferred=!duplicate;
    saveWork();return tk;
  }
  const tk={id:"task-"+Date.now().toString(36)+Math.floor(Math.random()*999),
    title:data.title,desc:data.desc||"",employeeId:data.employeeId||null,
    priority:data.priority||"medium",due:data.due||"",
    alertId:data.alertId||null,related:data.related||"",
    status:"open",createdBy:S.user?S.user.role:"manager",
    createdAt:new Date().toISOString()};
  TASKS.unshift(tk);saveWork();return tk;
}
function assignAlertToEmployee(alertId,employeeId){
  const a=ALERTS.find(x=>x.id===alertId);if(!a)return null;
  const existing=openTaskForAlert(alertId);
  const duplicate=!!existing&&existing.employeeId===employeeId;
  const transferred=!!existing&&!duplicate;
  a.employeeId=employeeId;a.status="assigned";
  const tk=createTask({title:a.title,desc:a.action,employeeId,priority:a.sev,
    due:"",alertId,related:nm(a.asset)});
  saveWork();return {task:tk,duplicate,transferred};
}
let RESOLVED_EVENTS=loadWork("rt-resolved-v1",[]);
function saveResolved(){try{LS.setItem("rt-resolved-v1",JSON.stringify(RESOLVED_EVENTS));}catch(e){}}
const unseenResolved=()=>RESOLVED_EVENTS.filter(e=>e&&!e.seen);
function markResolvedSeen(){RESOLVED_EVENTS.forEach(e=>{if(e)e.seen=true;});saveResolved();}
function pushResolved(employeeId,title,taskId,alertId){
  const key=normNoNums(title)+":"+employeeId;
  if(RESOLVED_EVENTS.some(e=>!e.seen&&normNoNums(e.title)+":"+e.employeeId===key))return;
  RESOLVED_EVENTS.unshift({id:"res-"+Date.now().toString(36)+Math.floor(Math.random()*999),
    employeeId,title,taskId:taskId||null,alertId:alertId||null,
    at:new Date().toISOString(),seen:false});
  RESOLVED_EVENTS=RESOLVED_EVENTS.slice(0,50);saveResolved();
}
function completeTask(id,note,comment,byEmployeeId){
  const tk=TASKS.find(x=>x.id===id);if(!tk)return null;
  const wasOpen=tk.status!=="done";
  if(wasOpen){
    tk.status="done";tk.completionNote=note;tk.completionComment=comment||"";
    tk.completedBy=byEmployeeId||tk.employeeId;
    tk.completedAt=new Date().toISOString();
  }
  if(tk.alertId){const a=ALERTS.find(x=>x.id===tk.alertId);if(a)a.status="resolved";}
  if(wasOpen&&byEmployeeId)pushResolved(byEmployeeId,tk.title,tk.id,tk.alertId);
  saveWork();return tk;
}
function resolveAlertByEmployee(alertId,employeeId){
  const a=ALERTS.find(x=>x.id===alertId);if(!a||a.status==="resolved")return null;
  a.status="resolved";
  const tk=TASKS.find(x=>x.alertId===alertId&&x.status!=="done");
  if(tk){tk.status="done";tk.completionNote=t("doneStatus");tk.completedBy=employeeId;
    tk.completedAt=new Date().toISOString();}
  if(employeeId)pushResolved(employeeId,a.title,tk?tk.id:null,alertId);
  saveWork();return a;
}
function reopenTask(id){
  const tk=TASKS.find(x=>x.id===id);if(!tk)return null;
  tk.status="open";delete tk.completionNote;delete tk.completionComment;
  delete tk.completedBy;delete tk.completedAt;
  if(tk.alertId){const a=ALERTS.find(x=>x.id===tk.alertId);if(a&&a.status==="resolved")a.status="assigned";}
  saveWork();return tk;
}

let ACCOUNT_REQUESTS=loadWork("rt-account-requests-v1",[]);
let PASSWORD_RESETS=loadWork("rt-password-resets-v1",[]);
function saveRequests(){
  try{LS.setItem("rt-account-requests-v1",JSON.stringify(ACCOUNT_REQUESTS));
      LS.setItem("rt-password-resets-v1",JSON.stringify(PASSWORD_RESETS));}catch(e){}
}
const pendingAccountRequests=()=>ACCOUNT_REQUESTS.filter(r=>r.status==="pending").length;
const pendingPasswordResets=()=>PASSWORD_RESETS.filter(r=>r.status==="pending").length;
const usernamePending=(u)=>ACCOUNT_REQUESTS.some(r=>r.status==="pending"&&normU(r.username)===normU(u));
function submitAccountRequest(data){
  const existing=ACCOUNT_REQUESTS.find(r=>r.status==="pending"&&normU(r.username)===normU(data.username));
  if(existing)return existing;
  const req={id:"req-"+Date.now().toString(36)+Math.floor(Math.random()*999),
    name:data.name,phone:data.phone,branch:data.branch||"sahab",
    type:EMP_TYPES.includes(data.type)?data.type:"other",
    username:normU(data.username),password:normD(data.password),
    status:"pending",createdAt:new Date().toISOString()};
  ACCOUNT_REQUESTS.unshift(req);saveRequests();return req;
}
function approveAccountRequest(id){
  const req=ACCOUNT_REQUESTS.find(r=>r.id===id&&r.status==="pending");
  if(!req||usernameTaken(req.username))return null;
  const emp=addEmployee({name:req.name,type:req.type,branch:req.branch,
    phone:req.phone,username:req.username,password:req.password});
  req.status="approved";saveRequests();return emp;
}
function rejectAccountRequest(id){
  const req=ACCOUNT_REQUESTS.find(r=>r.id===id&&r.status==="pending");
  if(!req)return null;
  req.status="rejected";saveRequests();return req;
}
const normPhone=(p)=>normD(p).replace(/[\s-]/g,"");
function submitPasswordReset(username,phone){
  const emp=EMPLOYEES.find(e=>normU(e.username)===normU(username));
  if(!emp||!normPhone(phone)||normPhone(emp.phone)!==normPhone(phone))return false;
  if(!PASSWORD_RESETS.some(r=>r.employeeId===emp.id&&r.status==="pending")){
    PASSWORD_RESETS.unshift({id:"rst-"+Date.now().toString(36)+Math.floor(Math.random()*999),
      employeeId:emp.id,username:emp.username,phone:emp.phone,
      status:"pending",createdAt:new Date().toISOString()});
    saveRequests();
  }
  return true;
}
function completePasswordReset(id,newPassword){
  const req=PASSWORD_RESETS.find(r=>r.id===id&&r.status==="pending");
  const emp=req?empById(req.employeeId):null;
  if(!req||!emp)return null;
  updateEmployee(emp.id,{...emp,password:normD(newPassword)});
  req.status="done";saveRequests();return emp;
}
function rejectPasswordReset(id){
  const req=PASSWORD_RESETS.find(r=>r.id===id&&r.status==="pending");
  if(!req)return null;
  req.status="rejected";saveRequests();return req;
}

function cleanupDemoDuplicates(){
  const facGroups=dedupeByExact(CUSTOM,r=>normText(r.name)+":"+normText(r.type),()=>0);
  facGroups.forEach(g=>{
    const ids=g.remove.map(r=>r.id);
    ids.forEach(id=>{
      const items=objArr(MON[id]);
      if(items.length)MON[g.keep.id]=[...objArr(MON[g.keep.id]),...items];
      delete MON[id];
    });
    CUSTOM=CUSTOM.filter(r=>!ids.includes(r.id));
  });
  DELFAC=[...new Set(DELFAC)];
  DELDEV=[...new Set(DELDEV)];
  Object.keys(MON).forEach(facId=>{
    const rows=objArr(MON[facId]).map((r,i)=>({...r,fac:facId,_idx:i}));
    const remove=new Set(dedupeByExact(rows,monitoredKeyOf,r=>r._idx)
      .flatMap(g=>g.remove.map(r=>r._idx)));
    MON[facId]=rows.filter(r=>!remove.has(r._idx)).map(({fac,_idx,...r})=>r);
  });
  const seedSerials=new Set(DEVICES.map(d=>normText(d.serial)));
  CUSTOM_DEVICES=CUSTOM_DEVICES.filter(d=>!seedSerials.has(normText(d.serial)));
  const devSeen=new Set();
  CUSTOM_DEVICES=CUSTOM_DEVICES.filter(d=>{
    const keys=[d.serial?"s:"+normText(d.serial):"",d.deviceId?"r:"+d.deviceId:"",d.id?"i:"+d.id:""].filter(Boolean);
    if(keys.some(k=>devSeen.has(k)))return false;
    keys.forEach(k=>devSeen.add(k));
    return true;
  });
  const empRefs=id=>TASKS.filter(r=>r.employeeId===id).length+ALERTS.filter(r=>r.employeeId===id).length;
  dedupeByExact(EMPLOYEES,employeeKeyOf,r=>(r.active===false?0:10000000000000)+empRefs(r.id)*1000000000+timeOf(r))
    .forEach(g=>{
      const ids=g.remove.map(r=>r.id);
      TASKS.forEach(r=>{if(ids.includes(r.employeeId))r.employeeId=g.keep.id;
        if(ids.includes(r.completedBy))r.completedBy=g.keep.id;});
      ALERTS.forEach(r=>{if(ids.includes(r.employeeId))r.employeeId=g.keep.id;});
      RESOLVED_EVENTS.forEach(r=>{if(ids.includes(r.employeeId))r.employeeId=g.keep.id;});
      PASSWORD_RESETS.forEach(r=>{if(ids.includes(r.employeeId))r.employeeId=g.keep.id;});
      EMPLOYEES=EMPLOYEES.filter(r=>!ids.includes(r.id));
    });
  dedupeDemoAlerts();
  const taskRemove=new Set(dedupeOpenTasks(TASKS,ALERTS).flatMap(g=>g.remove.map(r=>r.id)));
  TASKS=TASKS.filter(r=>!taskRemove.has(r.id));
  const reqRemove=new Set(dedupeByExact(ACCOUNT_REQUESTS,resetKeyOf,r=>timeOf(r))
    .flatMap(g=>g.remove.map(r=>r.id)));
  ACCOUNT_REQUESTS=ACCOUNT_REQUESTS.filter(r=>!reqRemove.has(r.id));
  const resetRemove=new Set(dedupeByExact(PASSWORD_RESETS,r=>
      r.status==="pending"?"reset:"+(r.employeeId||normU(r.username)):"",r=>timeOf(r))
    .flatMap(g=>g.remove.map(r=>r.id)));
  PASSWORD_RESETS=PASSWORD_RESETS.filter(r=>!resetRemove.has(r.id));
  const eventSeen=new Set();
  RESOLVED_EVENTS=RESOLVED_EVENTS.filter(e=>{
    if(!e||e.seen)return true;
    const key=normNoNums(e.title)+":"+e.employeeId;
    if(eventSeen.has(key))return false;
    eventSeen.add(key);
    return true;
  });
  saveFac();saveMon();saveDevices();saveWork();saveRequests();saveResolved();
}

const USERS={
  admin1234:{role:"admin",name:{ar:"المسؤول",en:"Admin"}},
  admin:{role:"admin",name:{ar:"المسؤول",en:"Admin"}},
  manager1234:{role:"manager",name:{ar:"مدير التشغيل",en:"Operations Manager"}},
  tech1234:{role:"tech",name:{ar:"فني الصيانة",en:"Maintenance Technician"}},
};
const ROLE_PAGES={
  owner:["overview","prices","alerts","employees","assign","facs","sensors","assets","branches","reports","savings","predictions","settings","methodology","team"],
  admin:["overview","prices","alerts","employees","assign","facs","sensors","assets","branches","reports","savings","predictions","settings","methodology","team"],
  manager:["overview","prices","alerts","employees","assign","facs","sensors","assets","branches","reports","savings","predictions","methodology","team"],
  tech:["tasks","alerts","assets","predictions","methodology","team"],
};
const NAV=[
  {group:"home",items:[["overview","overview"],["tasks","tasks"]]},
  {group:"monitoring",items:[["prices","prices"],["alerts","alerts"],["assets","assets"],["branches","branches"]]},
  {group:"analysis",items:[["reports","reports"],["savings","savings"],["predictions","predictions"]]},
  {group:"admin",items:[["employees","employees"],["assign","tasks"],["facs","facs"],["sensors","sensors"],["settings","settings"]]},
  {group:"about",items:[["methodology","methodology"],["team","employees"]]},
];

const ICON_PATHS={
  overview:'<rect x="3.5" y="3.5" width="7" height="7"/><rect x="13.5" y="3.5" width="7" height="7"/><rect x="3.5" y="13.5" width="7" height="7"/><rect x="13.5" y="13.5" width="7" height="7"/>',
  tasks:'<rect x="5" y="4" width="14" height="17"/><path d="M9 4.5V3h6v1.5M9 11l2 2 4-4M9 17h6"/>',
  prices:'<path d="M5 21V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15M3.5 21h13M15 10l2.5 2.5V18a2 2 0 0 0 4 0v-6.5L19 9M8 8h4v4H8z"/>',
  alerts:'<path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 3h-15L6 16ZM10 21a2.2 2.2 0 0 0 4 0"/>',
  assets:'<ellipse cx="12" cy="5" rx="7" ry="2.5"/><path d="M5 5v14c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V5M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
  branches:'<path d="M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 1 1 13 0C18.5 15.6 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2.4"/>',
  reports:'<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5"/>',
  savings:'<path d="M4 4v16h16M7 15l4-5 3.5 3L19 7M15.5 7H19v3.5"/>',
  predictions:'<path d="M4 14a8 8 0 1 1 16 0M12 14l4-4.5M3.5 18.5h17"/>',
  settings:'<path d="M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>',
  methodology:'<path d="M8 6 3.5 12 8 18M16 6l4.5 6L16 18M9.5 15.5l2 2 3.5-4"/>',
  facs:'<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 10h4v11M2.5 21h19M8 7h2m3 0h1M8 11h2m3 0h1M8 15h2m3 0h1"/>',
  employees:'<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.8-3.2 3.1-5 6-5s5.2 1.8 6 5M16 5.2a3.5 3.5 0 0 1 0 6.1M17.8 15.4c1.7.7 2.8 2.3 3.2 4.6"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
  check:'<path d="m4.5 12.5 5 5 10-11"/>',
  download:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  chevron:'<path d="m6 9.5 6 6 6-6"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19"/>',
  moon:'<path d="M20 13.5A8.5 8.5 0 1 1 10.5 4a7 7 0 0 0 9.5 9.5Z"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="16"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  bolt:'<path d="M13 2.5 4.5 13.5H11L9.5 21.5 19 10h-6.5L13 2.5Z"/>',
  wrench:'<path d="M14.5 6.5a4.5 4.5 0 0 1 6-4.2L17 5.8l1.8 3 3.7-.5a4.5 4.5 0 0 1-5.9 4.4L7 22a2.1 2.1 0 0 1-3-3l9.1-9.6a4.5 4.5 0 0 1 1.4-2.9Z"/>',
  arrowUp:'<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
  play:'<path d="M7 4.5v15l13-7.5-13-7.5Z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  sensors:'<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M6 6a8.5 8.5 0 0 0 0 12M18 6a8.5 8.5 0 0 1 0 12"/>',
};
const cleanUser=(u)=>{
  if(!isObj(u)||typeof u.username!=="string"||typeof u.role!=="string")return null;
  if(typeof u.name!=="string"&&!(isObj(u.name)&&typeof u.name.ar==="string"))u={...u,name:u.username};
  return u;
};
const state={
  lang:LS.getItem("rt-lang")==="en"?"en":"ar",
  theme:LS.getItem("rt-theme-v3")==="dark"?"dark":"light",
  user:cleanUser(readJson(SS,"rt-user")),
  facility:"factory", activeFacs:(()=>{const a=strArr(readJson(LS,"rt-active-facilities-v1"));if(a.length)return a;const one=LS.getItem("rt-active-facility-v1");return[typeof one==="string"&&one?one:"factory"];})(), page:"overview", period:"d30",
  alertFilter:"all", plan:new Set([1,2]), prices:null, priceError:false,
  roi:{bill:22000,diesel:18500,fleet:24,cost:30000},
  notif:(()=>{const n=readJson(LS,"rt-notif");if(isObj(n))return{whatsapp:!!n.whatsapp,email:!!n.email};return{whatsapp:true,email:false};})(), imported:null, livePaused:false, liveElec:null, liveTank:null,
  taskFilter:"all", sensorStatus:"all", sensorType:"all", sensorQuery:"",
  empForm:{name:"",type:"maintenance",specialty:"",branch:"sahab",phone:"",username:"",password:"1234",pages:null},
  editingEmpId:null, showPass:new Set(),
  taskForm:{title:"",desc:"",employeeId:"",priority:"medium",due:"",related:""},
  account:null, accountLoading:false, accountError:false, employee:null, empToken:null,
};
const S=state;
S.activeFacs=[...new Set(S.activeFacs)].filter(id=>FACILITIES[id]||CUSTOM.find(f=>f.id===id));
if(!S.activeFacs.length)S.activeFacs=["factory"];
S.facility=S.activeFacs[0];
cleanupDemoDuplicates();
S.activeFacs=[...new Set(S.activeFacs)].filter(id=>FACILITIES[id]||CUSTOM.find(f=>f.id===id));
if(!S.activeFacs.length)S.activeFacs=["factory"];
S.facility=S.activeFacs[0];
const t=(k)=>(STR[S.lang]||STR.ar)[k]||k;
const ar=()=>S.lang==="ar";
const loc=()=>ar()?"ar-JO-u-nu-latn":"en-US";
const isMgr=()=>S.user&&["admin","manager","owner"].includes(S.user.role);
const alertMine=(a,me)=>!!me&&(a.employeeId===me.id||TASKS.some(x=>x.alertId===a.id&&x.employeeId===me.id));
const isEmpUser=()=>!!S.user&&(S.user.role==="employee"||S.user.role==="tech");
const empCan=(page)=>{if(!isEmpUser())return true;const emp=currentEmployee();return emp?cleanPages(emp.pages,emp.type).includes(page):page==="tasks";};
const visibleAlerts=()=>isMgr()?ALERTS:(!empCan("alerts")?[]:ALERTS.filter(a=>alertMine(a,currentEmployee())));
const openAlerts=()=>visibleAlerts().filter(a=>a.status!=="resolved").length;
const nm=(o)=>typeof o==="string"?o:!isObj(o)?"":(typeof o[S.lang]==="string"?o[S.lang]:typeof o.ar==="string"?o.ar:typeof o.en==="string"?o.en:"");
const en=(o)=>esc(nm(o));
let _bump=()=>{};const setBump=f=>{_bump=f};const rp=()=>_bump();
const num=(n)=>{const v=+n;return isFinite(v)?v:0;};
const fmt=(n)=>isFinite(+n)?new Intl.NumberFormat("en-US").format(Math.round(+n)):"—";

const fmtShort=(n)=>{const v=num(n),a=Math.abs(v),trim=x=>String(Math.round(x*100)/100);
  if(a>=1e6)return trim(v/1e6)+" "+(ar()?"مليون":"M");
  if(a>=1e5)return trim(v/1e3)+" "+(ar()?"ألف":"K");
  return fmt(v);};
const pct1=(v)=>isFinite(+v)?(Math.round(+v*10)/10).toFixed(1):"—";

const shortName=(name)=>{const p=String(name||"").trim().split(/\s+/).filter(Boolean);
  return p.length>2?p[0]+" "+p[p.length-1]:String(name||"");};
const esc=(s)=>String(s).replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

S.facDetail=null;S.monEdit=null;
ICON_PATHS.close='<path d="M6 6l12 12M18 6L6 18"/>';
ICON_PATHS.eye='<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
ICON_PATHS.copy='<rect x="9" y="9" width="11" height="11"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>';
ICON_PATHS.key='<circle cx="8" cy="15" r="4.5"/><path d="m11.2 11.8 8.3-8.3M16 7l3 3M13.5 9.5l2.5 2.5"/>';
ICON_PATHS.edit='<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"/>';
ICON_PATHS.lock='<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><path d="M12 15v2"/>';
ICON_PATHS.unlock='<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 7.7-1.6"/><path d="M12 15v2"/>';
ICON_PATHS.power='<path d="M12 3v8"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>';
function reportRows(){
  const f=facData();
  return [
    [t("facility"),facName()],[t("period"),t(S.period)],
    [t("monthlyCost"),f.cost],[t("detectedWaste"),f.waste],[t("expectedSaving"),f.saving],
    [t("activeAlerts"),openAlerts()],
  ];
}

const SEV_RANK={urgent:0,medium:1,low:2};
function reportData(){
  const f=facData();
  const alerts=visibleAlerts().filter(a=>a.status!=="resolved")
    .sort((a,b)=>SEV_RANK[a.sev]-SEV_RANK[b.sev]||b.cost-a.cost).slice(0,5);
  return{f,alerts,assets:assetLists(),
    issued:new Date().toLocaleDateString(loc(),{dateStyle:"long"}),
    kpis:[
      {label:t("monthlyCost"),value:f.cost,unit:t("jod"),color:"#2C5A79"},
      {label:t("detectedWaste"),value:f.waste,unit:t("jod"),color:"#B9821E"},
      {label:t("expectedSaving"),value:f.saving,unit:t("jod"),color:"#2F9155"},
      {label:t("activeAlerts"),value:openAlerts(),unit:t("alertUnit"),color:"#C03221"},
    ]};
}
const SEV_STYLE={urgent:["#FBE9E7","#C03221"],medium:["#FBF0D9","#8A5A00"],low:["#E3F2E7","#2F9155"]};

function drawReportCanvas(){
  const W=1240,H=1754,M=70,R=W-M,L=M,CW=W-2*M;
  const cv=document.createElement("canvas");cv.width=W;cv.height=H;
  const c=cv.getContext("2d");
  const F=(w,s)=>`${w} ${s}px "Alexandria","Helvetica Neue",Helvetica,Arial,"Segoe UI",Tahoma,"Noto Sans Arabic",sans-serif`;
  const rtl=ar();
  const rr=(x,y,w,h)=>{c.beginPath();c.rect(x,y,w,h);};

  const tx=(txt,x,y)=>{c.direction=rtl?"rtl":"ltr";c.textAlign=rtl?"right":"left";c.fillText(txt,x,y);};
  const txEnd=(txt,x,y)=>{c.direction=rtl?"rtl":"ltr";c.textAlign=rtl?"left":"right";c.fillText(txt,x,y);};
  const txC=(txt,x,y)=>{c.direction=rtl?"rtl":"ltr";c.textAlign="center";c.fillText(txt,x,y);};
  const wrap=(txt,maxW)=>{const words=String(txt).split(/\s+/),lines=[];let line="";
    words.forEach(w=>{const test=line?line+" "+w:w;
      if(c.measureText(test).width>maxW&&line){lines.push(line);line=w;}else line=test;});
    if(line)lines.push(line);return lines;};
  const section=(y,title)=>{c.fillStyle="#2A9D8F";c.fillRect(L,y,6,34);
    c.fillStyle="#111827";c.font=F(700,31);tx(title,rtl?R-20:L+20,y+27);return y+52;};
  const tableHead=(y,cols)=>{c.fillStyle="#264653";rr(L,y,CW,54,8);c.fill();
    c.fillStyle="#FFFFFF";c.font=F(700,25);
    cols.forEach(col=>{if(col.c)txC(col.h,col.x+col.w/2,y+37);
      else tx(col.h,rtl?col.x+col.w-18:col.x+18,y+37);});
    return y+54;};
  const rowLine=(y,h,i)=>{if(i%2){c.fillStyle="#F3F4F6";c.fillRect(L,y,CW,h);}
    c.strokeStyle="#E5E7EB";c.lineWidth=1;c.beginPath();
    c.moveTo(L,y+h);c.lineTo(R,y+h);c.stroke();};

  c.fillStyle="#FFFFFF";c.fillRect(0,0,W,H);

  c.fillStyle="#264653";c.fillRect(0,0,W,158);
  c.fillStyle="#2A9D8F";c.fillRect(0,158,W,6);
  c.fillStyle="#FFFFFF";c.font=F(700,42);tx(t("repTitle"),rtl?R:L,74);
  c.fillStyle="#C7D8DC";c.font=F(400,25);
  tx(`${t("activeFacs")}: ${facName()} · ${t("period")}: ${t(S.period)}`,rtl?R:L,122);
  c.direction="ltr";c.textAlign=rtl?"left":"right";
  const lx=rtl?L:R-56;
  c.fillStyle="#31404F";rr(lx,28,56,56,13);c.fill();
  c.strokeStyle="#E5E7EB";c.lineWidth=3;c.beginPath();
  c.moveTo(lx+28,36);c.bezierCurveTo(lx+35,45,lx+40,50,lx+40,58);
  c.arc(lx+28,58,12,0,Math.PI);c.bezierCurveTo(lx+16,50,lx+21,45,lx+28,36);c.stroke();
  c.fillStyle="#2A9D8F";c.beginPath();
  c.moveTo(lx+31,48);c.lineTo(lx+23,62);c.lineTo(lx+28,62);c.lineTo(lx+26,71);
  c.lineTo(lx+35,58);c.lineTo(lx+30,58);c.closePath();c.fill();
  c.fillStyle="#FFFFFF";c.font=F(700,30);c.fillText("ReturnTrue",rtl?L:R,116);

  let y=section(196,t("repInfo"));
  c.fillStyle="#F3F4F6";rr(L,y,CW,138);c.fill();
  c.strokeStyle="#D8E2E4";rr(L,y,CW,138);c.stroke();
  const d=reportData();
  const info=[[t("activeFacs"),facName()],[t("period"),t(S.period)],[t("issued"),d.issued]];
  info.forEach((r,i)=>{const ry=y+44+i*44;
    c.fillStyle="#6B7280";c.font=F(600,25);tx(r[0],rtl?R-24:L+24,ry);
    c.fillStyle="#111827";c.font=F(700,26);txEnd(r[1],rtl?L+24:R-24,ry);});
  y+=168;

  y=section(y,t("kpis"));
  const kCols=rtl?[{h:t("kpis"),x:L+560,w:540},{h:t("valueCol"),x:L+200,w:340,c:1},{h:t("unitCol"),x:L,w:180,c:1}]
                 :[{h:t("kpis"),x:L,w:540},{h:t("valueCol"),x:L+560,w:340,c:1},{h:t("unitCol"),x:L+920,w:180,c:1}];
  y=tableHead(y,kCols);
  d.kpis.forEach((k,i)=>{const h=56;rowLine(y,h,i);
    c.fillStyle=k.color;c.beginPath();
    c.arc(rtl?R-26:L+26,y+h/2,8,0,7);c.fill();
    c.fillStyle="#111827";c.font=F(600,27);tx(k.label,rtl?R-52:L+52,y+37);
    c.fillStyle=k.color;c.font=F(700,32);txC(fmt(k.value),kCols[1].x+kCols[1].w/2,y+39);
    c.fillStyle="#6B7280";c.font=F(400,24);txC(k.unit,kCols[2].x+kCols[2].w/2,y+37);
    y+=h;});
  y+=28;

  y=section(y,t("topAlerts"));
  const aW=[130,440,210,180,140];
  const aHeads=[t("severity"),t("alertCol"),t("assetCol"),t("ownerCol"),t("costCol")];
  let ax=rtl?R:L;
  const aCols=aW.map((w,i)=>{const col={h:aHeads[i],x:rtl?ax-w:ax,w,c:i===0||i===4};ax+=rtl?-w:w;return col;});
  y=tableHead(y,aCols);
  if(!d.alerts.length){c.fillStyle="#6B7280";c.font=F(400,26);tx(t("noAlerts"),rtl?R-18:L+18,y+44);y+=66;}
  d.alerts.forEach((a,i)=>{
    c.font=F(600,25);const lines=wrap(nm(a.title),aCols[1].w-36).slice(0,2);
    const h=Math.max(60,lines.length*32+22);rowLine(y,h,i);
    const[bg,fg]=SEV_STYLE[a.sev]||SEV_STYLE.medium;
    c.fillStyle=bg;rr(aCols[0].x+12,y+h/2-20,aCols[0].w-24,40);c.fill();
    c.fillStyle=fg;c.font=F(700,24);txC(t(a.sev),aCols[0].x+aCols[0].w/2,y+h/2+9);
    c.fillStyle="#111827";c.font=F(600,25);
    lines.forEach((ln,j)=>tx(ln,rtl?aCols[1].x+aCols[1].w-18:aCols[1].x+18,
      y+h/2-(lines.length-1)*17+9+j*34));
    c.font=F(400,25);
    tx(nm(a.asset),rtl?aCols[2].x+aCols[2].w-18:aCols[2].x+18,y+h/2+9);
    tx(alertOwnerLabel(a),rtl?aCols[3].x+aCols[3].w-18:aCols[3].x+18,y+h/2+9);
    c.fillStyle="#111827";c.font=F(700,26);
    txC(`${fmt(a.cost)} ${t("jod")}`,aCols[4].x+aCols[4].w/2,y+h/2+9);
    y+=h;});
  y+=28;

  y=section(y,t("assetsSum"));
  const colW=(CW-32)/3;
  const groups=[
    {title:t("tanks"),color:"#1F7A6D",rows:d.assets.tanks.map(x=>({n:assetLabel(x),
      s:`${t("level")} ${fmt(x.pct)}% · ${t("runOut")} ${daysLabel(x.days)}`,
      bar:x.pct,barColor:x.pct<25?"#C03221":x.pct<55?"#B9821E":"#2A9D8F"}))},
    {title:t("generators"),color:"#264653",rows:d.assets.gens.map(g=>({n:assetLabel(g),
      s:`${fmt(g.h)} ${t("hours")} · ${t("nextService")}: ${nm(g.svc)}`}))},
    {title:t("fleet"),color:"#3E6E8E",rows:d.assets.fleet.map(v=>({n:assetLabel(v),
      s:`${t("consumption")}: ${v.v}`}))},
  ];
  const maxRows=Math.max(...groups.map(g=>g.rows.length));
  const rowH=84;const boxH=54+maxRows*rowH+10;
  groups.forEach((g,gi)=>{
    const gx=rtl?R-colW-gi*(colW+16):L+gi*(colW+16);
    c.fillStyle="#FFFFFF";rr(gx,y,colW,boxH);c.fill();
    c.strokeStyle="#D8E2E4";rr(gx,y,colW,boxH);c.stroke();
    c.fillStyle=g.color;c.fillRect(gx,y,colW,54);
    c.fillStyle="#FFFFFF";c.font=F(700,26);
    c.direction=rtl?"rtl":"ltr";c.textAlign=rtl?"right":"left";
    c.fillText(g.title,rtl?gx+colW-18:gx+18,y+37);
    c.font=F(700,24);c.textAlign=rtl?"left":"right";
    c.fillText(fmt(g.rows.length),rtl?gx+18:gx+colW-18,y+37);
    g.rows.forEach((r,i)=>{const ry=y+54+i*rowH;
      if(i){c.strokeStyle="#E4EAF0";c.beginPath();c.moveTo(gx+14,ry);c.lineTo(gx+colW-14,ry);c.stroke();}
      c.fillStyle="#111827";c.font=F(600,22);
      const nl=wrap(r.n,colW-36).slice(0,2);
      nl.forEach((ln,j)=>tx(ln,rtl?gx+colW-18:gx+18,ry+26+j*25));
      c.fillStyle="#5B6B72";c.font=F(400,20);
      wrap(r.s,colW-36).slice(0,1).forEach((ln)=>tx(ln,rtl?gx+colW-18:gx+18,ry+26+nl.length*25+4));
      if(r.bar!=null){const bw=colW-36,bx=gx+18,by=ry+rowH-8;
        c.fillStyle="#E4EAF0";c.fillRect(bx,by,bw,6);
        c.fillStyle=r.barColor;c.fillRect(rtl?bx+bw*(1-r.bar/100):bx,by,bw*r.bar/100,6);}
    });
  });
  y+=boxH+30;

  c.strokeStyle="#E5E7EB";c.beginPath();c.moveTo(L,H-118);c.lineTo(R,H-118);c.stroke();
  c.fillStyle="#6B7280";c.font=F(600,24);tx(t("demoFoot"),rtl?R:L,H-72);
  c.direction="ltr";c.textAlign=rtl?"left":"right";c.font=F(400,23);
  c.fillText("ReturnTrue · "+t("slogan"),rtl?L:R,H-72);
  c.fillStyle="#6B7280";c.font=F(400,22);txC(rtl?"صفحة 1 من 1":"Page 1 of 1",W/2,H-40);
  return cv;
}
function pdfBlob(){return pdfBlobFromCanvas(drawReportCanvas());}
function pdfBlobFromCanvas(cv){
  const b64=cv.toDataURL("image/jpeg",0.92).split(",")[1];
  const bin=atob(b64),img=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)img[i]=bin.charCodeAt(i);
  const enc=new TextEncoder(),parts=[],offsets=[];let len=0;
  const push=(p)=>{const b=typeof p==="string"?enc.encode(p):p;parts.push(b);len+=b.length;};
  const obj=(n,body)=>{offsets[n]=len;push(`${n} 0 obj\n`);push(body);push("\nendobj\n");};
  push("%PDF-1.4\n");
  obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
  obj(2,"<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R "+
        "/Resources << /XObject << /Im1 5 0 R >> >> >>");
  const stream="q 595 0 0 842 0 0 cm /Im1 Do Q";
  obj(4,`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  offsets[5]=len;
  push(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} `+
       `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`);
  push(img);push("\nendstream\nendobj\n");
  const xref=len;
  push("xref\n0 6\n0000000000 65535 f \n"+
    [1,2,3,4,5].map(n=>String(offsets[n]).padStart(10,"0")+" 00000 n ").join("\n")+
    `\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts,{type:"application/pdf"});
}

const CRC_TABLE=(()=>{const tb=new Int32Array(256);
  for(let n=0;n<256;n++){let v=n;for(let k=0;k<8;k++)v=v&1?0xEDB88320^(v>>>1):v>>>1;tb[n]=v;}
  return tb;})();
const crc32=(bytes)=>{let v=-1;
  for(let i=0;i<bytes.length;i++)v=(v>>>8)^CRC_TABLE[(v^bytes[i])&255];
  return (v^-1)>>>0;};
function zipStore(files){
  const enc=new TextEncoder(),parts=[],central=[];let len=0;
  const u16=(v)=>new Uint8Array([v&255,(v>>8)&255]);
  const u32=(v)=>new Uint8Array([v&255,(v>>8)&255,(v>>16)&255,(v>>24)&255]);
  files.forEach(f=>{
    const name=enc.encode(f.name),data=enc.encode(f.data),crc=crc32(data),at=len;
    [u32(0x04034b50),u16(20),u16(0x800),u16(0),u16(0),u16(0x21),u32(crc),
     u32(data.length),u32(data.length),u16(name.length),u16(0),name,data]
      .forEach(p=>{parts.push(p);len+=p.length;});
    central.push({name,crc,size:data.length,at});
  });
  const cdAt=len;
  central.forEach(e=>{
    [u32(0x02014b50),u16(20),u16(20),u16(0x800),u16(0),u16(0),u16(0x21),u32(e.crc),
     u32(e.size),u32(e.size),u16(e.name.length),u16(0),u16(0),u16(0),u16(0),
     u32(0),u32(e.at),e.name].forEach(p=>{parts.push(p);len+=p.length;});
  });
  [u32(0x06054b50),u16(0),u16(0),u16(central.length),u16(central.length),
   u32(len-cdAt),u32(cdAt),u16(0)].forEach(p=>parts.push(p));
  return new Blob(parts,{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
const xmlEsc=(s)=>String(s==null?"":s)
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,"")
  .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,"")
  .replace(/[<>&"']/g,
  (ch)=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&apos;"}[ch]));
function xlsxBlob(){
  const d=reportData();

  const ST={title:1,sub:2,section:3,head:4,label:5,text:6,num:7,center:8,
    urgent:9,medium:10,low:11,foot:12,labelAlt:13,textAlt:14,numAlt:15,centerAlt:16};
  const alt=(base,i)=>i%2?ST[base+"Alt"]:ST[base];
  const rows=[];let r=0;
  const row=(cells,h)=>{r++;rows.push({r,h,cells});return r;};
  const merges=[];
  const wide=(txt,style,h)=>{const n=row([{v:txt,s:style}],h);merges.push(`A${n}:E${n}`);};
  const blank=()=>row([],10);
  wide(t("repTitle"),ST.title,34);
  wide(`ReturnTrue · ${t("demoFoot")}`,ST.sub,24);
  blank();
  wide(t("repInfo"),ST.section,26);
  [[t("activeFacs"),facName()],[t("period"),t(S.period)],[t("issued"),d.issued]]
    .forEach(p=>{const n=row([{v:p[0],s:ST.label},{v:p[1],s:ST.text}],24);
      merges.push(`B${n}:E${n}`);});
  blank();
  wide(t("kpis"),ST.section,26);
  const kh=row([{v:t("kpis"),s:ST.head},{v:"",s:ST.head},{v:t("valueCol"),s:ST.head},{v:t("unitCol"),s:ST.head},{v:"",s:ST.head}],26);
  merges.push(`A${kh}:B${kh}`,`D${kh}:E${kh}`);
  d.kpis.forEach((k,i)=>{const n=row([{v:k.label,s:alt("label",i)},{v:"",s:alt("label",i)},{v:k.value,s:alt("num",i)},{v:k.unit,s:alt("center",i)},{v:"",s:alt("center",i)}],26);
    merges.push(`A${n}:B${n}`,`D${n}:E${n}`);});
  blank();
  wide(t("topAlerts"),ST.section,26);
  row([t("severity"),t("alertCol"),t("assetCol"),t("ownerCol"),t("costCol")]
    .map(h=>({v:h,s:ST.head})),24);
  if(!d.alerts.length)wide(t("noAlerts"),ST.text,24);
  d.alerts.forEach((a,i)=>row([
    {v:t(a.sev),s:ST[a.sev]||ST.medium},{v:nm(a.title),s:alt("text",i)},
    {v:nm(a.asset),s:alt("text",i)},{v:alertOwnerLabel(a),s:alt("text",i)},
    {v:a.cost,s:alt("num",i)}],44));
  blank();
  wide(t("assetsSum"),ST.section,26);
  const ah=row([t("typeCol"),t("assetCol"),t("detailsCol"),t("statusCol"),""]
    .map(h=>({v:h,s:ST.head})),26);
  merges.push(`D${ah}:E${ah}`);
  let ai=0;
  const assetRow=(type,name,details,status)=>{
    const n=row([{v:type,s:alt("label",ai)},{v:name,s:alt("text",ai)},
      {v:details,s:alt("text",ai)},{v:status,s:alt("center",ai)},{v:"",s:alt("center",ai)}],38);
    ai++;merges.push(`D${n}:E${n}`);};
  d.assets.tanks.forEach(x=>assetRow(t("tanks"),assetLabel(x),
    `${t("level")} ${x.pct}% · ${t("runOut")} ${daysLabel(x.days)}`,
    x.pct<25?t("urgent"):t("ready")));
  d.assets.gens.forEach(g=>assetRow(t("generators"),assetLabel(g),
    `${fmt(g.h)} ${t("hours")} · ${t("nextService")}: ${nm(g.svc)}`,
    g.svc.en==="This week"?t("serviceDue"):t("ready")));
  d.assets.fleet.forEach(v=>assetRow(t("fleet"),assetLabel(v),
    `${t("consumption")}: ${v.v}`,
    parseFloat(v.v)>10?t("highCons"):t("normalCons")));
  blank();
  wide(`${t("demoFoot")} · ReturnTrue — نرجعلك نتيجة صحيحة`,ST.foot,24);

  return xlsxBlobFromRows(rows,merges);
}
function xlsxBlobFromRows(rows,merges){
  const colName=(i)=>"ABCDE"[i];
  const secondary=new Set();
  merges.forEach(m=>{
    const mm=/^([A-E])(\d+):([A-E])(\d+)$/.exec(m);if(!mm)return;
    for(let r=+mm[2];r<=+mm[4];r++)for(let c=mm[1].charCodeAt(0);c<=mm[3].charCodeAt(0);c++)
      if(!(c===mm[1].charCodeAt(0)&&r===+mm[2]))secondary.add(String.fromCharCode(c)+r);
  });
  const maxRow=rows.reduce((a,row)=>Math.max(a,row.r),1);
  const sheetRows=rows.map(row=>{
    const cells=row.cells.map((cell,i)=>{
      const ref=colName(i)+row.r;
      if(secondary.has(ref)||cell.v===""||cell.v==null)
        return `<c r="${ref}" s="${cell.s}"/>`;
      return typeof cell.v==="number"
        ?(Number.isFinite(cell.v)?`<c r="${ref}" s="${cell.s}"><v>${cell.v}</v></c>`:`<c r="${ref}" s="${cell.s}"/>`)
        :`<c r="${ref}" s="${cell.s}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(cell.v)}</t></is></c>`;
    }).join("");
    return `<row r="${row.r}"${row.h?` ht="${row.h}" customHeight="1"`:""}>${cells}</row>`;
  }).join("");
  const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="A1:E${maxRow}"/>
<sheetViews><sheetView workbookViewId="0"${ar()?' rightToLeft="1"':""}>
<pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/>
<selection pane="bottomLeft" activeCell="A3" sqref="A3"/>
</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols><col min="1" max="1" width="20" customWidth="1"/><col min="2" max="2" width="52" customWidth="1"/>
<col min="3" max="3" width="30" customWidth="1"/><col min="4" max="4" width="26" customWidth="1"/>
<col min="5" max="5" width="18" customWidth="1"/></cols>
<sheetData>${sheetRows}</sheetData>
<mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join("")}</mergeCells>
<printOptions horizontalCentered="1"/>
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/>
<headerFooter><oddFooter>&amp;CReturnTrue — نرجعلك نتيجة صحيحة · &amp;P / &amp;N</oddFooter></headerFooter>
</worksheet>`;
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts>
<fonts count="5">
<font><name val="Arial"/><family val="2"/><sz val="11"/></font>
<font><name val="Arial"/><family val="2"/><b/><color rgb="FFFFFFFF"/><sz val="16"/></font>
<font><name val="Arial"/><family val="2"/><b/><color rgb="FFFFFFFF"/><sz val="12"/></font>
<font><name val="Arial"/><family val="2"/><b/><sz val="11"/></font>
<font><name val="Arial"/><family val="2"/><b/><sz val="12"/></font>
</fonts>
<fills count="10">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF264653"/><bgColor rgb="FF264653"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF1F7A6D"/><bgColor rgb="FF1F7A6D"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF2F5F8"/><bgColor rgb="FFF2F5F8"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF8E3E3"/><bgColor rgb="FFF8E3E3"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF7ECD4"/><bgColor rgb="FFF7ECD4"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE3EBF5"/><bgColor rgb="FFE3EBF5"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFEAF6F4"/><bgColor rgb="FFEAF6F4"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF2A9D8F"/><bgColor rgb="FF2A9D8F"/></patternFill></fill>
</fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>
<left style="thin"><color rgb="FFD8DFE7"/></left>
<right style="thin"><color rgb="FFD8DFE7"/></right>
<top style="thin"><color rgb="FFD8DFE7"/></top>
<bottom style="thin"><color rgb="FFD8DFE7"/></bottom>
<diagonal/>
</border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="17">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="8" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="4" fillId="8" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="8" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  const sheetName=ar()?"تقرير الطاقة":"Energy Report";
  return zipStore([
    {name:"[Content_Types].xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`},
    {name:"_rels/.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`},
    {name:"xl/workbook.xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<bookViews><workbookView activeTab="0"/></bookViews>
<sheets><sheet name="${xmlEsc(sheetName)}" sheetId="1" r:id="rId1"/></sheets>
<calcPr calcId="191029"/>
</workbook>`},
    {name:"xl/_rels/workbook.xml.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`},
    {name:"xl/styles.xml",data:styles},
    {name:"xl/worksheets/sheet1.xml",data:sheet},
  ]);
}
let dlUrls={};
function refreshDownloads(){
  Object.values(dlUrls).forEach(u=>URL.revokeObjectURL(u));
  dlUrls={
    pdf:URL.createObjectURL(pdfBlob()),
    xls:URL.createObjectURL(xlsxBlob()),
    tpl:URL.createObjectURL(new Blob(["date,electricity_kwh,diesel_litres\n2026-12-01,4200,610\n2026-12-02,4350,590\n"],{type:"text/csv"})),
  };
}
function roiCalc(){
  const r=S.roi;
  const waste=r.bill*0.14+r.diesel*0.55+r.fleet*38;
  const saving=waste*0.62, payback=saving>0?r.cost/saving:0;
  return {waste,saving,payback,net:saving*12,three:saving*36-r.cost};
}
function roiResultsHtml(c){
  return `<div><div class="mu">${t("estWaste")}</div><div class="bn" title="${fmt(c.waste)}">${fmtShort(c.waste)}</div></div><div><div class="mu">${t("payback")}</div><div class="bn">${c.payback>0?pct1(c.payback):"—"} <small>${t("months")}</small></div></div><div><div class="mu">${t("netAnnual")}</div><div class="bn" title="${fmt(c.net)}">${fmtShort(c.net)}</div></div><div><div class="mu">${t("threeYear")}</div><div class="bn" title="${fmt(c.three)}">${fmtShort(c.three)}</div></div>`;
}
function parseTypedNum(v){
  const clean=String(v).replace(/[٠-٩]/g,c=>"٠١٢٣٤٥٦٧٨٩".indexOf(c))
    .replace(/[۰-۹]/g,c=>"۰۱۲۳۴۵۶۷۸۹".indexOf(c)).replace(/[,٬\s]/g,"");
  if(!clean||!/^-?\d*\.?\d*$/.test(clean))return NaN;
  return parseFloat(clean);
}

const TARIFF=[[160,0.050],[300,0.100],[500,0.120],[600,0.150],[750,0.180],[1000,0.220],[Infinity,0.260]];

let pricesInFlight=null;
async function loadPrices(){
  if(pricesInFlight)return pricesInFlight;
  pricesInFlight=(async()=>{try{const res=await fetch("/api/prices",{headers:{Accept:"application/json"}});const json=await res.json();if(!res.ok||!json.ok)throw new Error(json.message||"unavailable");S.prices=json;S.priceError=false;}catch(e){S.priceError=true;}rp();})();
  try{return await pricesInFlight;}finally{pricesInFlight=null;}
}
const allowedPages=()=>{if(isEmpUser()){const emp=currentEmployee();return emp?cleanPages(emp.pages,emp.type):["tasks"];}return (S.user&&ROLE_PAGES[S.user.role])||["overview"];};
const groupOf=(page)=>{for(const g of NAV)if(g.items.some(i=>i[0]===page))return g.group;return "home";};
const myOpenTasks=()=>{const me=currentEmployee();return me?TASKS.filter(tk=>tk.employeeId===me.id&&tk.status!=="done"):[];};
const notifCount=()=>{
  if(S.account){
    const tasks=objArr(S.account.tasks);
    const alerts=objArr(S.account.alerts);
    const alertSigs=new Set();
    const openAlertCount=alerts.filter(x=>{
      if(x.status==="resolved")return false;
      if(S.employee&&x.employee_id!==S.employee.id)return false;
      const sig=alertSignature(x);
      if(alertSigs.has(sig))return false;
      alertSigs.add(sig);
      return true;
    }).length;
    if(S.employee)return tasks.filter(tk=>tk.employee_id===S.employee.id&&tk.status!=="done").length+(empCan("alerts")?openAlertCount:0);
    const resetUsers=new Set(objArr(S.account.passwordResets).filter(r=>r.status==="pending").map(r=>normU(r.username)).filter(Boolean));
    return openAlertCount+resetUsers.size;
  }
  if(isMgr())return openAlerts()+pendingAccountRequests()+pendingPasswordResets()+unseenResolved().length;
  const mine=myOpenTasks();
  const linked=new Set(mine.map(tk=>tk.alertId).filter(x=>x!=null));
  return mine.length+visibleAlerts().filter(a=>a.status!=="resolved"&&!linked.has(a.id)).length;
};
const isoOf=(y,m,d)=>y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0");
const parseIso=(v)=>{const p=String(v||"").split("-").map(Number);return p.length===3&&p[0]>0?new Date(p[0],p[1]-1,p[2]):null;};
const fmtDate=(v)=>{const d=parseIso(v);if(!d)return t("pickDate");return DF(ar()?"ar-JO-u-nu-latn":"en-US",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(d).replace("،","");};
const fmtDateShort=(v)=>{const d=parseIso(v);if(!d)return t("noDue");return DF(ar()?"ar-JO-u-nu-latn":"en-GB",{day:"numeric",month:"long",year:"numeric"}).format(d);};
function addScenBonus(n){SCEN_BONUS+=n;}
function setCUSTOM(v){CUSTOM=v;} function setDELFAC(v){DELFAC=v;} function setMON(v){MON=v;}
function setCUSTOM_DEVICES(v){CUSTOM_DEVICES=v;} function setDELDEV(v){DELDEV=v;}
function assetLists(){
  const multi=S.activeFacs.length>1,
    comb=list=>S.activeFacs.flatMap(id=>list.map(x=>multi?{...x,fac:oneFacName(id)}:x));
  return{tanks:comb(TANKS),gens:comb(GENS),fleet:comb(FLEET)};
}

const assetLabel=(x)=>nm(x.n)+(x.fac?" — "+x.fac:"");

function alertOwnerLabel(a){
  const tk=TASKS.find(x=>x.alertId===a.id);
  const emp=empById(a.employeeId||(tk&&tk.employeeId));
  if(emp)return empName(emp);
  return t(a.owner==="tech"?"roleTech":"roleManager");
}

function arPlural(n,one,two,few,many){
  if(!ar())return n+" "+many;
  if(n===1)return one; if(n===2)return two;
  if(n>=3&&n<=10)return n+" "+few;
  return n+" "+many;
}
const daysLabel=(n)=>arPlural(n,"يوم واحد","يومان","أيام","يوماً");
function agoLabel(mins){
  mins=num(mins);
  if(mins<1)return t("agoNow");
  if(mins<60)return ar()?"قبل "+arPlural(mins,"دقيقة","دقيقتين","دقائق","دقيقة"):t("agoMin").replace("{n}",mins);
  if(mins<1440){const h=Math.round(mins/60);
    return ar()?"قبل "+arPlural(h,"ساعة","ساعتين","ساعات","ساعة"):t("agoHour").replace("{n}",h);}
  const d=Math.round(mins/1440);
  return ar()?"قبل "+arPlural(d,"يوم","يومين","أيام","يوماً"):t("agoDay").replace("{n}",d);
}

function authErrText(error){
  const m=String((error&&(error.message||error.code))||error||"").toLowerCase();
  const code=String((error&&error.code)||"").toLowerCase();
  if(/rate limit|too many|over_email_send_rate_limit|over_request_rate_limit/.test(m)||/rate_limit/.test(code))return t("authErrRate");
  if(/invalid login credentials|invalid credentials|invalid_grant/.test(m)||code==="invalid_credentials")return t("authErrCreds");
  if(/email not confirmed|not confirmed|confirm your email/.test(m)||code==="email_not_confirmed")return t("authErrUnconfirmed");
  if(/already registered|already exists|user already|email.*taken|duplicate/.test(m)||/user_already_exists|email_exists/.test(code))return t("authErrExists");
  if(/password.*(weak|short|at least|should be|easy)|weak password/.test(m)||code==="weak_password")return t("authErrWeakPass");
  if(/expired|otp_expired|invalid.*(token|link)|token.*invalid/.test(m)||/otp_expired/.test(code))return t("authErrExpired");
  if(/failed to fetch|network|load failed/.test(m))return t("authErrNetwork");
  return t("authError");
}

export {authErrText,arPlural,daysLabel,agoLabel,alertOwnerLabel,assetLists,assetLabel,isObj,objArr,strArr,LS,SS,DF,normD,normU,STR,FACILITIES,PAT,CUSTOM,DELFAC,saveFac,facSet,facData,FAC_NAMES,oneFacName,facName,facTypeLabel,allFacs,MON_NAMES,MON_UNITS,MON,monItems,saveMon,BRANCHES,ALERTS,TANKS,GENS,FLEET,RECS,AUDIT,DEV_TYPES,DEVICES,CUSTOM_DEVICES,DELDEV,allDevices,saveDevices,EMP_TYPES,EMP_PAGE_OPTIONS,TECH_PAGES,TYPE_PAGES,defaultPages,cleanPages,empTypeLabel,SEED_EMPLOYEES,SEED_TASKS,EMPLOYEES,suggestUsername,TASKS,saveWork,empById,empName,taskText,branchName,currentEmployee,usernameTaken,employeeLogin,addEmployee,updateEmployee,setEmployeeActive,deleteEmployee,createTask,openTaskForAlert,assignAlertToEmployee,completeTask,reopenTask,RESOLVED_EVENTS,unseenResolved,markResolvedSeen,resolveAlertByEmployee,USERS,ROLE_PAGES,NAV,ICON_PATHS,S,t,ar,loc,isMgr,alertMine,visibleAlerts,openAlerts,nm,rp,setBump,num,fmt,fmtShort,pct1,shortName,esc,reportRows,reportData,SEV_RANK,pdfBlob,xlsxBlob,xlsxBlobFromRows,refreshDownloads,roiCalc,parseTypedNum,TARIFF,loadPrices,allowedPages,empCan,isEmpUser,groupOf,myOpenTasks,notifCount,isoOf,parseIso,fmtDate,fmtDateShort,addScenBonus,setCUSTOM,setDELFAC,setMON,setCUSTOM_DEVICES,setDELDEV,ACCOUNT_REQUESTS,PASSWORD_RESETS,saveRequests,pendingAccountRequests,pendingPasswordResets,usernamePending,submitAccountRequest,approveAccountRequest,rejectAccountRequest,submitPasswordReset,completePasswordReset,rejectPasswordReset,DEV_CONN,LIVE,getAdminKey,setAdminKey,isDemoDevice,deviceInterval,fmtReadingVal,mergeLiveDevice,fetchLiveReadings,fetchDeviceHistory,apiFetch,syncDeviceAlerts,createDeviceRemote,deleteDeviceRemote,copyText,deviceCurl,currentAssets,cleanupDemoDuplicates,dedupeDemoAlerts};
