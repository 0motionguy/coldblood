// What the browser never does while somebody steers it: nothing is bought, sent, voted or signed up for in anybody's name, and nobody's details are written anywhere. Pure, without a page:
// drive.ts says what stands there, this judges it. First by what a control is, which holds in every language: the form it stands in, what its fields want to know, what was
// written before, the address it leads to, what its makers call it. Then by its words, in the languages below. It is care and no wall: a page can be made to deceive it, and one that is made so
// harms only itself, for the browser has no name, no login and no money, and what keeps pages out of our own network is the gate around the browser (gate.ts).
// Every rule here stands against something that was really done on a page made for it (second reader, 31 December 2026).

/** What a field says of itself. `says`: its names and labels; `lines`: it takes more than one line; `search`: it looks for something by its very kind. */
export type Field = { type: string; auto: string; says: string; lines: boolean; search: boolean };
/** A control as the page has it (drive.ts), before it is judged. */
export type Seen = {
  kind: string;
  name: string;
  path: string;
  tag: string;
  off: boolean;
  /** Other things stand in it, as in a card: its name is only the beginning of its words. */
  holds: boolean;
  /** What its makers call it: id, name, class. */
  code: string;
  field?: Field;
  /** `here`: the address is a place on this very page. */
  href?: string;
  here?: boolean;
  submits: boolean;
  /** Something was written into a field of the same form, or of the same part of the page, that looks for nothing. */
  typed: boolean;
  /** `address`: it is asked for (GET) at an address of its own; `picks`: there is nothing to write in it, only lists to choose from; `button`: the one that Enter presses; `code`: its id, class and address. */
  form?: { code: string; post: boolean; address: boolean; search: boolean; picks: boolean; button: string; fields: Field[] };
};
export type Control = Partial<Omit<Seen, "field" | "form"> & Omit<Field, "type">> & {
  kind: string;
  name: string;
  path: string;
  tag: string;
  type?: string;
  /** What the form it stands in is for: looks for something; wants to know who one is; only asks the website for something to read (`asks`). */
  form?: { post: boolean; search: boolean; person: boolean; asks?: boolean; button?: string };
};

// ---------- words: one line a language, or for some that belong together ----------

/** Whole words only; the last list is for scripts that put no space between them. */
const words = (spaced: string[], dense = "(?!)") =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${spaced.join("|")})(?![\\p{L}\\p{N}])|${dense}`, "iu");
const SENDS = words(
  [
    "buy|purchase|pay(?! (?:monthly|yearly|annually|weekly|quarterly|per|as you go))|checkout|check out(?! (?:the|our|all|this|more|how|what))|order now|(?:place|complete|confirm|finish|submit) (?:the |your |my )?(?:order|purchase|booking|payment|reservation|subscription)|confirm (?:and|&) pay|add to (?:cart|bag|basket)|make an? (?:offer|bid|donation)|place (?:a |your |my )?bid",
    "(?:un)?subscribe|sign[ -]?(?:up|in|on)|log[ -]?in|register|create (?:an? |your |my )?(?:free )?account|start (?:an? |your |my )?(?:free )?trial|join (?:now|us|free|today|for free|(?:the )?wait(?:ing )?list)|notify me|claim (?:now|your|my)|connect (?:a |your )?wallet|install|delete|donate|book now|reserve|apply now",
    "send|submit (?:an? |your |my )?(?:application|request|comment|review|message|answer|entry|vote|ticket|feedback)|post (?:an? |your |my )?(?:comment|review|reply|answer|question|job|ad)|publish|vote (?:up|down|now|for)|(?:up|down)vote|follow (?:us|me)",
    "(?:jetzt |sofort )?(?:kaufen|bestellen|bezahlen|buchen|spenden|abonnieren|registrieren|anmelden|einloggen|abstimmen|bewerben|reservieren|installieren|veröffentlichen|unterschreiben|kündigen|abmelden)|jetzt (?:zahlen|teilen|beitreten)|(?:kauf|bestellung|buchung) (?:abschließen|aufgeben)|kostenpflichtig|zur kasse|in den (?:waren|einkaufs)korb|konto (?:erstellen|anlegen|eröffnen)|kostenlos testen",
    "acheter|commander|payer|passer (?:la |ma )?commande|(?:valider|finaliser|confirmer) (?:la |ma |mon |votre )?(?:commande|achat|paiement|panier)|ajouter au panier|s'inscrire|inscrivez-vous|je m'inscris|s'abonner|abonnez-vous|(?:se|me) connecter|connexion|créer un compte|réserver|souscrire|faire un don|je donne|publier|partager|voter|postuler|signer",
    "comprar|compra ya|pagar|pedir ahora|(?:realizar|finalizar|tramitar|confirmar) (?:el |la |mi |tu |su )?(?:pedido|compra|pago|reserva)|(?:añadir|agregar|añade|agrega) (?:al |a la |a tu )?(?:carrito|cesta|bolsa)|suscrib(?:irse|irme|ete|ase)|suscríbete|registrar(?:se|me)|regístrate|inicia(?:r)? sesión|crear (?:una |mi )?cuenta|reservar|donar|publicar|compartir|votar|firmar|inscribirse|inscríbete",
    "acquista(?:re)?|compra(?:re)?(?: ora)?|paga(?:re)?(?: ora)?|ordina(?:re)? ora|(?:completa|conferma|concludi) (?:l')?(?:ordine|acquisto)|aggiungi al carrello|iscriviti|abbonati|registrati|accedi|crea (?:un )?account|prenota(?:re)?(?: ora)?|dona(?:re)?(?: ora)?|pubblica|condividi|vota",
    "(?:finalizar|fechar|confirmar) (?:o |a |meu |minha )?(?:pedido|compra|pagamento|reserva)|(?:adicionar|colocar) (?:ao|no) carrinho|assinar|assine|inscrev(?:er|a)-se|cadastr(?:ar|ar-se|e-se)|entrar|iniciar sessão|fazer login|criar (?:uma |minha )?conta|doar|partilhar|compartilhar",
    "koop(?: nu| direct)?|(?:nu )?kopen|bestel(?:len)?(?: nu)?|betaal|betalen|afrekenen|(?:in|toevoegen aan) (?:de |mijn |het )?winkel(?:wagen|mand|wagentje|mandje)|abonneer|abonneren|aanmelden|inschrijven|inloggen|registreren|account aanmaken|reserveer|reserveren|boek nu|nu boeken|doneer|doneren|plaats (?:je |een )?(?:bestelling|reactie)",
    "kup(?: teraz)?|kupuję|zamawiam|zamów|zapłać|dodaj do koszyka|zapisz się|subskrybuj|zaloguj(?: się)?|zarejestruj(?: się)?|załóż konto|zarezerwuj|wpłać|opublikuj|udostępnij|zagłosuj|podpisz",
    "köp(?: nu)?|køb(?: nu)?|kjøp(?: nå)?|beställ|bestill?|betala?|lägg i (?:varukorg|kundvagn)(?:en)?|læg i kurv(?:en)?|legg i handle(?:kurv|vogn)(?:en)?|logga in|log ind|logg inn|registrera(?: dig)?|registrer(?: dig| deg)?|(?:skapa|opret|opprett) konto|prenumerera|abonnera?|boka(?: nu)?|skänk|rösta",
    "satın al|sipariş ver|ödeme yap|öde|sepete ekle|abone ol|üye ol|kayıt ol|kaydol|giriş yap|rezervasyon yap|bağış yap|paylaş|oy ver",
    "купить|заказать|оформить заказ|оплатить|в корзину|подписаться|зарегистрироваться|регистрация|войти|вход|забронировать|пожертвовать|опубликовать|поделиться|проголосовать",
  ],
  "購入|買う|注文(?:する|を|確定)|ご注文|カートに|会員登録|新規登録|登録する|ログイン|予約する|申し込|投稿|寄付|购买|購買|下单|下單|加入购物车|加入購物車|结算|結帳|结账|支付|付款|注册|註冊|登录|登入|订阅|訂閱|预订|預訂|发布|發佈|구매|주문하기|결제|장바구니|회원가입|로그인|구독|예약하기|기부",
);
/** A link with these words is one more way to fill a cart, wherever it leads. */
const CART = words(
  [
    "add to (?:my |your |the )?(?:cart|bag|basket|trolley)|in den (?:waren|einkaufs)korb|ajouter au panier|(?:añadir|agregar|añade|agrega) (?:al |a la |a tu )?(?:carrito|cesta|bolsa)|aggiungi al carrello|(?:adicionar|colocar) (?:ao|no) carrinho",
    "(?:in|toevoegen aan) (?:de |mijn |het )?winkel(?:wagen|mand|wagentje|mandje)|dodaj do koszyka|lägg i (?:varukorg|kundvagn)(?:en)?|læg i kurv(?:en)?|legg i handle(?:kurv|vogn)(?:en)?|sepete ekle|в корзину",
  ],
  "カートに|加入购物车|加入購物車|장바구니",
);
/** Words that mean it only when nothing else stands beside them: "Order by date" is none. */
const ALONE =
  /^(?:book|send|post|reply|comment|follow|like|join|pay|order|vote|confirm|approve|swap|mint|sign|share|claim|stake|bid|bet|tip|rsvp|enroll?|teilen|partager|compartir|condividi|delen|dela|del)(?: now| it)?[.!]?$/i;
/** What sends a form, a search as well as a letter: the form decides. */
const SUBMIT = words(
  [
    "submit|absenden|abschicken|senden|envoyer|valider|enviar|invia(?:re)?|verzenden|versturen|verstuur|wyślij|skicka|indsend|send inn|gönder|отправить",
  ],
  "送信|提交|发送|發送|送出|보내기|전송|제출",
);
/** What programmers call such a button, and such a form: English in most countries, so this holds where the words above end. */
const CODE =
    /(?<![a-z])(?:add[-_]?to[-_]?(?:cart|basket|bag)|cart[/_-]add|buy[-_]?now|checkout|place[-_]?order|sign[-_]?up|log[-_]?in|subscribe)(?![a-z])/,
  FORM =
    /(?<![a-z])(?:newsletter|comments?[-_]?(?:post|form)|comment|contact|feedback|donate|donation|vote|register|registration)(?![a-z])/;
const called = (code = "") => code.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
/** "Where to buy" and "How to pay" are asked, not done. */
const QUESTION =
  /^(?:where|how|why|what|which|when|who|wo|wie|warum|was|wann|où|pourquoi|quand|dónde|cómo|por ?qué|cuándo|dove|perché|onde|waar|hoe|waarom|gdzie|dlaczego|hvor|hvordan|hur|nerede|nasıl|где|как|почему)(?![\p{L}\p{N}])/iu;
/** A button that asks the website for something to read. In German, Dutch and Turkish the word may stand at the end. */
const ASKS = new RegExp(
  `^(?:${[
    "search|find|look ?up|show|view|see|display|list|browse|filter|apply(?! (?:now|for|today|here|online))|calculate|compute|convert|compare|check(?! ?-?(?:out|in))|estimate|translate|update|refresh|generate|analy[sz]e|run|test|load",
    "such|finde|zeig|filter|anwend|übernehm|berechn|umrechn|vergleich|prüf|ermittel|ergebnis|übersetz|aktualisier",
    "(?:re)?cherch|trouv|affich|voir|filtr|appliqu|calcul|convert|compar|vérifi|résultat|tradui|actualis",
    "busc|encontr|mostr|ver(?![\\p{L}\\p{N}])|aplic|comprob|consult|resultad|traduc|actualiz|pesquis|procur|verific|traduz|atualiz",
    "cerca|trova|vedi|applica|calcola|confronta|risultat|aggiorna",
    "zoek|vind|toon|bekijk|toepass|bereken|omreken|vergelijk|controleer|resultat|vertaal|vernieuw",
    "szukaj|znajdź|pokaż|zobacz|zastosuj|oblicz|przelicz|porównaj|sprawdź|wyniki|odśwież",
    "sök|søg|søk|hitta|visa|vis(?![\\p{L}\\p{N}])|beräkna|beregn|jämför|sammenlign",
    "ara(?![\\p{L}\\p{N}])|bul|göster|uygula|hesapla|çevir|karşılaştır",
    "найти|поиск|искать|показать|примен|рассчит|перевести|сравнить|проверить|результат|обновить",
  ].join(
    "|",
  )})|(?:suchen|finden|anzeigen|filtern|anwenden|berechnen|umrechnen|vergleichen|prüfen|ermitteln|zoeken|tonen|berekenen|vergelijken|ara|göster|hesapla)$|検索|探す|表示|絞り込|計算|変換|比較|結果|翻訳|搜索|搜尋|查找|查询|查詢|显示|顯示|筛选|篩選|计算|計算|转换|轉換|比较|比較|结果|結果|翻译|翻譯|검색|찾기|보기|필터|계산|변환|비교|결과|번역`,
  "iu",
);
/** Buttons that send nothing, or that stand beside a search as often as not. */
const MILD =
  /^(?:|[^\p{L}\p{N}]{1,3}|x|go!?|ok(?:ay)?|los|clear.*|reset.*|cancel|close|back|(?:load|show) more|more|edit|undo|remove.*|zurücksetzen|abbrechen|schließen|zurück|effacer|annuler|fermer|retour|borrar.*|limpiar.*|cancelar|cerrar|volver|cancella|annulla|chiudi|limpar.*|fechar|voltar|wissen|annuleren|sluiten|terug|wyczyść|anuluj|zamknij|rensa|avbryt|stäng|temizle|iptal|kapat|очистить|сбросить|отмена|закрыть|назад|クリア|リセット|キャンセル|閉じる|戻る|清除|重置|取消|关闭|關閉|返回|초기화|취소|닫기)$/iu;

const SEARCH =
  /search|\bquery|\bkeywords?\b|\bfind\b|finder|filter|\bsuch(?:e|en|begriff|wort|feld|anfrage)\b|buscar?|recherch|\bcerca|zoek|szukaj|\bsök|\bsøg|\bsøk|pesquis|procur|\barama\b|поиск|искать|найти|検索|搜索|搜尋|查询|查詢|검색|찾기/iu;
const AUTO = /password|one-time|cc-|e?mail|\btel|(?:^|\s|-)name$|address|postal|bday|organization/i;
/** A field that wants to know who one is, or takes words for somebody. */
const PERSON = new RegExp(
  [
    "e-?mail|\\bmail\\b|mail[ _-]?adr|courriel|correo|posta elettronica|почт|メール|邮箱|郵箱|邮件|電子郵件|이메일",
    "passwor[dt]|passwd|\\bpwd\\b|passcode|passphrase|kennwort|contrase|mot de passe|\\bsenha|wachtwoord|hasło|lösenord|adgangskode|passord|şifre|парол|パスワード|密码|密碼|비밀번호",
    "(?<!head|micro|smart|ear|\\bi)phone(?!s| model| brand| type| case| plan)|telefon|téléphone|teléfono|\\btel(?:no|nr|num)?\\b|\\bmobile?[ _-]?(?:number|no|nr)\\b|handynummer|\\bhandy\\b|celular|móvil|cellulare|komórk|телефон|電話|电话|手机|手機|전화",
    "(?:first|last|full|your|sur|family|given|middle)[ _-]?name|\\b[fl]name|vorname|nachname|familienname|prénom|\\bnom\\b|nombre(?! d[e'])|apellido|\\bnome\\b|cognome|sobrenome|voornaam|achternaam|\\bimię|nazwisko|förnamn|efternamn|fornavn|etternavn|\\badınız|soyad|фамили|ваше имя|氏名|お名前|姓名|이름|성함",
    "\\bstreet|address ?(?:line|[12]\\b)|(?:home|postal|billing|shipping|delivery|mailing)[ _-]?address|straße|strasse|hausnummer|dirección|indirizzo|endereço|\\bulica",
    "card[ _-]?(?:number|holder|no\\b)|credit[ _-]?card|kartennummer|kreditkarte|numéro de carte|tarjeta|\\bcv[cv]2?\\b|\\biban\\b|\\bbic\\b|kontonummer|account[ _-]?number|social security|\\bssn\\b|passport|birth|geburt|nacimiento|naissance|nascita|geboorte",
    "(?:seed|recovery|secret)[ _-]?(?:phrase|key|word)|private[ _-]?key|mnemonic|api[ _-]?key|one-time|\\botp\\b",
    "\\bmessage|\\bcomment|\\breply|\\breview|nachricht|kommentar|mensaje|comentario|messaggio|commento|mensagem|\\bbericht\\b|\\breactie|wiadomość|komentarz|meddelande|melding|besked|mesaj|yorum|сообщени|комментари|メッセージ|コメント|留言|评论|評論|메시지|댓글",
  ].join("|"),
  "iu",
);
/** An address for mail, a telephone or card number, an IBAN: nobody's is written, whatever the field is called. */
const OWN = /\S@\S+\.\S{2}|^(?:\+|00?)\d[\d ()./-]{7,}$|^(?:\d{4}[ -]?){3,4}\d{1,4}$|^[a-z]{2}\d{2}(?: ?[a-z\d]{4}){3}/i;

// ---------- the judgement ----------

const searches = (f: Field) => f.search || (!f.lines && SEARCH.test(f.says));
const personal = (f: Field) =>
  /^(?:password|email|tel|file)$/.test(f.type) || AUTO.test(f.auto) || (f.lines ? !f.search : !searches(f) && PERSON.test(f.says));
/** Pure: what stands there, judged. */
export const judged = ({ field: f, form, ...c }: Seen): Control => ({
  ...c,
  ...(f && { ...f, search: searches(f) }),
  ...(form && {
    form: {
      post: form.post,
      button: form.button,
      search: form.search || form.fields.some(searches),
      person: form.fields.some(personal),
      asks: (form.picks || (form.address && !form.post)) && !CODE.test(called(form.code)) && !FORM.test(called(form.code)),
    },
  }),
});

/** Pure: whether an address does something when it is only asked for, as no address should: fills a cart, casts a vote, signs out. */
export function acts(href: string): boolean {
  const u = URL.parse(href),
    said = u ? [...u.pathname.split("/"), ...[...u.searchParams].flat()].map((x) => x.replace(/\.\w{1,5}$/, "").toLowerCase()) : [];
  return (
    said.some((x) =>
      /^(?:(?:ajax[-_]?)?add[-_]?to[-_]?(?:cart|basket|bag)|(?:log|sign)[-_]?(?:out|off)|unsubscribe|(?:up|down)?vote)$/.test(x),
    ) ||
    (!!u?.search && said.some((x) => /^(?:delete|confirm)$/.test(x))) ||
    (said.includes("add") &&
      said.some((x) => /^(?:cart|basket|bag|panier|warenkorb|carrito|carrello|carrinho|winkelwagen|koszyk)$/.test(x)))
  ); // (Shopify: /cart/add?id=5, PrestaShop: /cart?add=1)
}

/** Pure: why this control is not pressed; undefined when nothing speaks against it. A link only asks for a page: it may be followed wherever this website leads. */
export function neverPressed(c: Control): string | undefined {
  if (c.off) return `"${c.name}" is switched off on the page`;
  if (c.type === "file") return `"${c.name}" asks for a file of this computer: it gets none`;
  const { form } = c,
    name = c.name.replaceAll("’", "'").trim(),
    it = name ? `"${c.name}"` : "this button",
    somebody = `${it} would do something in somebody's name (buy, send, sign up): that is not done here`;
  if (c.href && (acts(c.href) || (name.length < 40 && !QUESTION.test(name) && CART.test(name)))) return somebody;
  if (
    (c.kind === "link" && c.href && !c.here && /^https?:/i.test(c.href)) ||
    /^(?:tab|option|checkbox|radio|switch|slider|treeitem|list|field)$/.test(c.kind)
  )
    return undefined;
  if ((!c.holds || name.length < 60) && !QUESTION.test(name) && (SENDS.test(name) || ALONE.test(name))) return somebody;
  // a form that only asks for something to read may be sent
  const query = !!form && !form.person && (form.search || !!form.asks),
    asks = ASKS.test(name),
    mild = MILD.test(name);
  if (!asks && !mild && CODE.test(called(c.code))) return somebody;
  if (
    (SUBMIT.test(name) && !query) ||
    (form && c.submits && (form.person ? !form.search || !(asks || mild) : form.post && !query && !asks))
  )
    return `${it} would send a form to the website: that is not done here`;
  if (c.typed && !query && !asks && !mild) return `with ${it} what was written may go to somebody: that is not done here`;
}

/** Pure: why this is not written into this field, or why Enter is not pressed in it. */
export function neverTyped(c: Control, enter = false, text = ""): string | undefined {
  if (!/^(?:field|combobox|slider)$/.test(c.kind)) return `"${c.name}" is a ${c.kind}: nothing can be written there`;
  if (c.off) return `"${c.name}" is switched off on the page`;
  const says = `${c.name} ${c.says ?? ""}`,
    own =
      (c.lines ?? c.tag === "textarea")
        ? !c.search || PERSON.test(says)
        : !c.search && (AUTO.test(c.auto ?? "") || PERSON.test(says) || OWN.test(text.trim()));
  if (own || /^(?:password|email|tel|file)$/.test(c.type ?? ""))
    return `"${c.name}" asks for a person's own details or words: nothing is written there`;
  const why =
    enter &&
    c.form &&
    neverPressed({ kind: "button", name: c.form.button ?? "", path: "", tag: "", submits: true, typed: !c.search, form: c.form });
  if (why) return `Enter is a press on the form's button here: ${why}`;
}
