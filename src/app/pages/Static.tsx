import { Link } from '../router';
import { SocialLinks } from '../chrome';
import { books, collections, SHOP } from '../data';
import { PageHead } from '../ui';
import { EMAIL } from '../config';
import { Mail, Truck, Wallet, ShieldCheck, StickyNote, ShoppingCart, RotateCcw } from 'lucide-react';
import { waMe, WHATSAPP } from '../config';
const Wrap = ({ t, d, children }: any) => <main id="main"><PageHead title={t} desc={d} /><div className="essay mx-auto px-4 pt-10 sm:px-6"><div className="desc-ar">{children}</div></div></main>;
const UPDATED = '21 أكتوبر 2026';
const A = ({ href, children }: any) => <a href={href} target="_blank" rel="noopener" className="font-semibold text-[var(--accent)] underline underline-offset-4">{children}</a>;
export function About() {
  return <Wrap t="عن الدار" d="مؤسسة الكود لنشر الكتب.">
    <p>مؤسسة الكود لنشر الكتب دار نشر متخصصة في تاريخ الخليج العربي والظفرة وأبوظبي وأدب الرحلات والشعر. هذا الموقع واجهة لتصفّح إصداراتها وشرائها. يضمّ {books.length} كتابًا في {collections.length} تصنيفات.</p>
    <ul className="plain-list mt-4">{collections.map(c => <li key={c.handle}><span aria-hidden="true" className="mark" /><span><Link to={`collection/${c.handle}/`} className="font-semibold text-[var(--accent)]">{c.title}</Link>{c.description?.[0] ? ` — ${c.description[0]}` : ''}</span></li>)}</ul>
    <p>المؤلف الظاهر على إصدارات المتجر هو <Link to="author/" className="font-semibold text-[var(--accent)]">علي أحمد الكندي المرر</Link>، شاعر وباحث في التاريخ والأدب والتراث المحلي.</p>
    <p>بيانات الكتب (العناوين والمؤلفون والأوصاف والأسعار والتوفّر والصور) مأخوذة من متجر الكود الرسمي <A href={SHOP}>alcode.ae</A>. عند إتمام الشراء تنتقل سلتك إلى ذلك المتجر، وفيه يتم الدفع والشحن. رسوم الشحن ثابتة: 25 د.إ. لكل طلب، بلا ضريبة إضافية.</p>
    <div className="mt-6 flex flex-wrap items-center gap-3"><SocialLinks /><Link to="books/" className="ink-btn">تصفّح الكتب</Link><Link to="author/" className="ghost-btn">سيرة المؤلف</Link></div>
  </Wrap>;
}
export const MailLink = ({ className = '' }: { className?: string }) => <a href={`mailto:${EMAIL}`} dir="ltr" className={`font-semibold text-[var(--accent)] underline underline-offset-4 ${className}`}>{EMAIL}</a>;
export function Contact() {
  return <Wrap t="تواصل معنا" d="للاستفسار عن الكتب أو الطلبات.">
    <section aria-labelledby="mail-h" data-testid="contact-email" className="not-prose rounded-3xl border border-[var(--border-strong)] bg-[var(--card)] p-6">
      <h2 id="mail-h" className="sec flex items-center gap-2 text-[var(--text-primary)]"><Mail size={22} aria-hidden="true" className="text-[var(--accent)]" />البريد الإلكتروني</h2>
      <p className="mt-2">راسلنا على <MailLink /> لأي استفسار عن الكتب أو طلبك.</p>
      <a href={`mailto:${EMAIL}`} className="ink-btn mt-4"><Mail size={18} aria-hidden="true" />أرسل رسالة</a>
    </section>
    <section aria-labelledby="wa-h" data-testid="contact-wa" className="not-prose mt-4 border border-[var(--border-strong)] border-t-2 border-t-[var(--accent)] bg-[var(--card)] p-6">
      <h2 id="wa-h" className="sec text-xl text-[var(--text-primary)]">واتساب</h2>
      <p className="mt-2">راسل المتجر على <a href={waMe('مرحباً، أستفسر عن إصدارات مؤسسة الكود.')} target="_blank" rel="noopener" dir="ltr" className="font-semibold text-[var(--accent)] underline underline-offset-4">+{WHATSAPP}</a>.</p>
      <a href={waMe('مرحباً، أستفسر عن إصدارات مؤسسة الكود.')} target="_blank" rel="noopener" className="ink-btn mt-4">ابدأ المحادثة</a>
    </section>
    <p>ويمكنك أيضًا التواصل عبر حساباتنا على إنستغرام وتيك توك.</p>
    <div className="mt-4"><SocialLinks /></div>
    <section aria-labelledby="order-h" className="not-prose mt-6 border border-[var(--border)] bg-[var(--card)] p-6">
      <h2 id="order-h" className="sec text-[var(--text-primary)]">مساعدة في الطلب</h2>
      <p className="mt-2">اختر الكتاب، أضفه إلى السلة، ثم أتمم الدفع على متجر الكود الرسمي. الشحن 25 د.إ. ثابتة، بلا ضريبة. إن احتجت مساعدة في طلب قائم راسلنا بالبريد أو واتساب أعلاه.</p>
      <div className="mt-4 flex flex-wrap gap-3"><Link to="cart/" className="ghost-btn">سلة التسوق</Link><Link to="shipping/" className="ghost-btn">الشحن</Link><Link to="faq/" className="ink-btn">الأسئلة الشائعة</Link></div>
    </section>
    <p className="mt-6">لأسئلة الشحن والدفع راجع <Link to="help/" className="font-semibold text-[var(--accent)] underline underline-offset-4">صفحة الشحن والأسئلة الشائعة</Link>.</p>
  </Wrap>;
}
const FAQ: [any, string, any][] = [
  [Truck, 'كم تكلفة الشحن؟', <>رسوم الشحن ثابتة: <b>25 د.إ. لكل طلب</b> مهما كان عدد الكتب.</>],
  [Wallet, 'هل تُضاف ضريبة على السعر؟', <>لا. لا تُضاف أي ضريبة؛ المبلغ الذي تدفعه هو مجموع أسعار الكتب مضافًا إليه 25 د.إ. للشحن.</>],
  [ShieldCheck, 'كيف يتم الدفع؟', <>عند الضغط على «إتمام الشراء» أو «اشترِ الآن» تنتقل إلى صفحة الدفع الآمنة في متجر الكود الرسمي على منصة Shopify، وهناك تُدخل بيانات الشحن والدفع.</>],
  [ShoppingCart, 'هل تبقى سلتي محفوظة إذا أغلقت الصفحة؟', <>نعم. تُحفظ السلة وقائمة الأمنيات في متصفحك على هذا الجهاز، فتجدها كما تركتها عند عودتك.</>],
  [StickyNote, 'هل أستطيع إضافة ملاحظة أو إهداء إلى طلبي؟', <>نعم. في صفحة السلة اكتب ملاحظتك (مثل اسم من تُهدي إليه الكتاب أو عبارة الإهداء)، وتُرسل مع طلبك إلى المتجر.</>],
  [RotateCcw, 'ما شروط البيع والاسترجاع؟', <>تسري شروط الخدمة المنشورة في <A href={`${SHOP}/policies/terms-of-service`}>متجر الكود الرسمي</A>. لأي استفسار عن طلبك راسلنا على <MailLink />.</>],
  [Mail, 'كيف أتواصل معكم؟', <>عبر واتساب <a href={waMe()} target="_blank" rel="noopener" dir="ltr" className="font-semibold text-[var(--accent)] underline underline-offset-4">+{WHATSAPP}</a>، أو البريد الإلكتروني <MailLink />، أو عبر حساباتنا على إنستغرام وتيك توك.</>],
];
export function Help() {
  return <Wrap t="الشحن والدفع والأسئلة الشائعة" d="كل ما تحتاج معرفته قبل الطلب.">
    <p>للاستفسار عن طلبك: واتساب <a href={waMe('مرحباً، أستفسر عن طلب من متجر الكود للكتب.')} target="_blank" rel="noopener" dir="ltr" className="font-semibold text-[var(--accent)] underline underline-offset-4">+{WHATSAPP}</a> أو البريد <MailLink />.</p>
    <div data-testid="faq" className="not-prose faq-open">{FAQ.map(([I, q, a]) => <article key={q}>
      <h2 className="flex items-center gap-3 text-lg font-bold text-[var(--text-primary)]"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--accent-subtle)] text-[var(--accent)]"><I size={20} aria-hidden="true" /></span><span>{q}</span></h2>
      <p className="mt-3 leading-8 text-[var(--text-secondary)]">{a}</p></article>)}</div>
  </Wrap>;
}
export function Privacy() {
  return <Wrap t="سياسة الخصوصية" d={`آخر تحديث: ${UPDATED}`}>
    <h2 className="sec text-[var(--text-primary)]">ما يُحفظ في متصفحك</h2>
    <p>يحفظ الموقع في متصفحك فقط (التخزين المحلي) محتوى سلة التسوق وقائمة الأمنيات واختيارك للوضع الفاتح أو الداكن ومحادثة المساعد. لا تُرسل المحادثة إلى المتجر، ويمكنك حذفها بمسح بيانات الموقع من المتصفح.</p>
    <p>إذا اشتركت في النشرة يُحفظ بريدك وتاريخ التسجيل. آراء القرّاء تُحفظ للمراجعة قبل نشرها.</p>
    <h2 className="sec text-[var(--text-primary)]">الشراء والدفع</h2>
    <p>عند الضغط على «إتمام الشراء» أو «اشترِ الآن» تنتقل إلى متجر الكود الرسمي (alcode.ae، على منصة Shopify) ومعك أرقام الكتب وكمياتها فقط. بيانات الدفع والشحن تُدخل هناك وتخضع لسياسة خصوصية ذلك المتجر.</p>
    <h2 className="sec text-[var(--text-primary)]">إحصاءات الزيارات</h2>
    <p>نستخدم <A href="https://www.goatcounter.com">GoatCounter</A> لإحصاء الزيارات إحصاءً عامًا دون ملفات تعريف ارتباط ودون تتبّع شخصي.</p>
    <h2 className="sec text-[var(--text-primary)]">الاستضافة والخطوط</h2>
    <p>يُستضاف الموقع على GitHub Pages، والخطوط والصور محفوظة على خادم الموقع نفسه.</p>
  </Wrap>;
}
export function Shipping() {
  return <Wrap t="الشحن" d="رسوم الشحن ثابتة لكل طلب.">
    <p>رسوم الشحن <b>25 د.إ. لكل طلب</b> مهما كان عدد الكتب. لا يوجد شحن مجاني، ولا حدّ أدنى أو أعلى يغيّر هذا الرسم.</p>
    <p>لا تُضاف ضريبة على السعر. المبلغ الذي تدفعه هو مجموع أسعار الكتب مضافًا إليه 25 د.إ.</p>
    <p>عند إتمام الشراء تنتقل إلى متجر الكود الرسمي على Shopify، وهناك تُدخل عنوان الشحن وتُكمل الدفع.</p>
    <p>الشحن ثابت 25 د.إ. لعناوين الإمارات التي يقبلها المتجر الرسمي، ومنها أبوظبي ودبي والشارقة وعجمان وأم القيوين ورأس الخيمة والفجيرة. مدة التوصيل يؤكدها المتجر الرسمي عند إتمام الطلب، أو عبر واتساب.</p>
    <p>للاستفسار عن طلبك: واتساب <a href={waMe('مرحباً، أستفسر عن شحن طلب من متجر الكود.')} target="_blank" rel="noopener" dir="ltr" className="font-semibold text-[var(--accent)] underline underline-offset-4">+{WHATSAPP}</a> أو البريد <MailLink />.</p>
    <p className="mt-4"><Link to="help/" className="ink-btn">الأسئلة الشائعة</Link></p>
  </Wrap>;
}
export function Returns() {
  return <Wrap t="الاسترجاع" d="شروط البيع والاسترجاع كما هي في المتجر الرسمي.">
    <p>تسري شروط الخدمة المنشورة في <A href={`${SHOP}/policies/terms-of-service`}>متجر الكود الرسمي</A> على البيع والشحن والاسترجاع. هذا الموقع واجهة للتصفّح، والدفع يتم هناك.</p>
    <p>لأي استفسار عن طلب قائم راسلنا على <MailLink /> أو واتساب <a href={waMe('مرحباً، أستفسر عن استرجاع أو طلب من متجر الكود.')} target="_blank" rel="noopener" dir="ltr" className="font-semibold text-[var(--accent)] underline underline-offset-4">+{WHATSAPP}</a>.</p>
    <p className="mt-4 flex flex-wrap gap-3"><Link to="terms/" className="ghost-btn">شروط الاستخدام</Link><Link to="contact/" className="ink-btn">تواصل معنا</Link></p>
  </Wrap>;
}
export function Terms() {
  return <Wrap t="شروط الاستخدام" d={`آخر تحديث: ${UPDATED}`}>
    <p>الأسعار المعروضة بالدرهم الإماراتي ومأخوذة من متجر الكود الرسمي. السعر والتوفّر النهائيان هما ما يظهر في صفحة الدفع على alcode.ae، وتسري عليهما شروط ذلك المتجر في البيع والشحن والاسترجاع.</p>
    <p>رسوم الشحن ثابتة: 25 د.إ. لكل طلب مهما كان عدد الكتب، والمبلغ النهائي هو مجموع أسعار الكتب مضافًا إليه رسوم الشحن.</p>
    <p>صور الأغلفة والأوصاف ملك لمؤسسة الكود لنشر الكتب، ولا يجوز إعادة نشرها دون إذن.</p>
  </Wrap>;
}
