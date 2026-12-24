"""Bildet aus einer deutschen Grundform die Formen, die js/arabic.js für die Kacheln braucht.

forms("sich ab|wenden") -> "wenden wendet wandte wende abgewandt|sich ab"
Schreibweise: „|“ trennt die abtrennbare Vorsilbe, „~“ am Anfang = wem, „=“ = feste Wendung (wird nicht gebeugt).
"""
import re

STRONG = {l.split()[0]: l.split()[1:] for l in """befehlen befiehlt befahl befohlen
beginnen beginnt begann begonnen
beißen beißt biss gebissen
bergen birgt barg geborgen
bersten birst barst geborsten
bieten bietet bot geboten
binden bindet band gebunden
bitten bittet bat gebeten
blasen bläst blies geblasen
bleiben bleibt blieb geblieben
braten brät briet gebraten
brechen bricht brach gebrochen
brennen brennt brannte gebrannt
bringen bringt brachte gebracht
denken denkt dachte gedacht
dringen dringt drang gedrungen
erschaffen erschafft erschuf erschaffen
essen isst aß gegessen
fahren fährt fuhr gefahren
fallen fällt fiel gefallen
fangen fängt fing gefangen
finden findet fand gefunden
fliegen fliegt flog geflogen
fliehen flieht floh geflohen
fließen fließt floss geflossen
geben gibt gab gegeben
gehen geht ging gegangen
gefallen gefällt gefiel gefallen
gelten gilt galt gegolten
genießen genießt genoss genossen
gewinnen gewinnt gewann gewonnen
gießen gießt goss gegossen
gleichen gleicht glich geglichen
greifen greift griff gegriffen
haben hat hatte gehabt
halten hält hielt gehalten
heben hebt hob gehoben
helfen hilft half geholfen
kennen kennt kannte gekannt
kommen kommt kam gekommen
können kann konnte gekonnt
laden lädt lud geladen
lassen lässt ließ gelassen
laufen läuft lief gelaufen
leiden leidet litt gelitten
leihen leiht lieh geliehen
lesen liest las gelesen
lügen lügt log gelogen
meiden meidet mied gemieden
messen misst maß gemessen
mögen mag mochte gemocht
nehmen nimmt nahm genommen
nennen nennt nannte genannt
offenbaren offenbart offenbarte offenbart
preisen preist pries gepriesen
raten rät riet geraten
reißen reißt riss gerissen
reiten reitet ritt geritten
rufen ruft rief gerufen
scheiden scheidet schied geschieden
scheinen scheint schien geschienen
schelten schilt schalt gescholten
schieben schiebt schob geschoben
schlafen schläft schlief geschlafen
schlagen schlägt schlug geschlagen
schließen schließt schloss geschlossen
schlingen schlingt schlang geschlungen
schmelzen schmilzt schmolz geschmolzen
schneiden schneidet schnitt geschnitten
schreiben schreibt schrieb geschrieben
schreien schreit schrie geschrien
schreiten schreitet schritt geschritten
schwinden schwindet schwand geschwunden
schwören schwört schwor geschworen
sehen sieht sah gesehen
sein ist war gewesen
senden sendet sandte gesandt
sinnen sinnt sann gesonnen
sitzen sitzt saß gesessen
spalten spaltet spaltete gespalten
sprechen spricht sprach gesprochen
stehen steht stand gestanden
stehlen stiehlt stahl gestohlen
steigen steigt stieg gestiegen
sterben stirbt starb gestorben
stoßen stößt stieß gestoßen
streichen streicht strich gestrichen
streiten streitet stritt gestritten
tragen trägt trug getragen
treffen trifft traf getroffen
treiben treibt trieb getrieben
treten tritt trat getreten
trinken trinkt trank getrunken
trügen trügt trog getrogen
tun tut tat getan
veranlassen veranlasst veranlasste veranlasst
verderben verdirbt verdarb verdorben
vergessen vergisst vergaß vergessen
verlieren verliert verlor verloren
wachsen wächst wuchs gewachsen
waschen wäscht wusch gewaschen
weichen weicht wich gewichen
vollenden vollendet vollendete vollendet
weisen weist wies gewiesen
wenden wendet wandte gewandt
werben wirbt warb geworben
werden wird wurde geworden
werfen wirft warf geworfen
wiegen wiegt wog gewogen
wissen weiß wusste gewusst
wollen will wollte gewollt
zeihen zeiht zieh geziehen
ziehen zieht zog gezogen
zwingen zwingt zwang gezwungen""".splitlines()}
INSEP = re.compile(r"^(be|er|ver|zer|ent|emp|wider|wieder|über|unter|um|durch)(?=...)")
SEEMS = {"bereiten", "beben", "beten", "bessern", "erben", "ernten", "beißen", "beginnen", "befehlen"}      # sieht nur nach Vorsilbe aus
GE = {"gelangen", "geloben", "gehorchen", "gewähren", "geziemen"}                                     # Vorsilbe „ge“ bleibt
WEM = set("""folgen nach|folgen nach|gehen begegnen helfen dienen gehorchen entgehen entkommen vertrauen schaden drohen bei|stehen
    berichten antworten befehlen an|befehlen an|kündigen vor|lesen widerstehen nach|ahmen grollen zürnen zu|hören zu|stimmen ein|flößen
    offenbaren nach|gehen ein|geben an|deuten vor|schreiben ab|schwören zu|weisen auf|erlegen zu|messen zu|teilen geben gebieten
    vor|stellen auf|lauern näher|kommen nahen ein|flüstern vergeben verzeihen voran|gehen verkünden raten voraus|gehen an|vertrauen""".split())
MIT = {"streiten": "mit ~", "sprechen": "mit ~", "spotten": "über …", "spielen": "mit ~", "lachen": "über …", "weinen": "um …", "verkehren": "mit ~",
       "um|gehen": "mit ~", "gelangen": "zu ~", "suchen": "…", "bitten": "…", "verlangen": "nach ~", "zweifeln": "an ~", "hoffen": "auf …", "trauern": "um …",
       "eilen": "zu ~", "gehen": "zu ~", "schwören": "~", "kämpfen": "gegen …", "auf|passen": "auf …", "hinab|gehen": "zu ~", "ein|treten": "in …", "los|gehen": "zu ~",
       "zurück|kehren": "zu ~", "sich um|wenden": "zu ~", "sich zu|wenden": "~", "sich nähern": "~", "sich ab|wenden": "von ~", "sich erbarmen": "=", "warten": "auf …",
       "sich widmen": "~", "sich widersetzen": "~", "sich beraten": "mit ~", "sich freuen": "über …", "sich wundern": "über …", "sich unterwerfen": "~", "sich an|schließen": "~"}
SICH3 = {"aus|suchen", "aus|denken", "herbei|wünschen", "zu|ziehen", "aus|erwählen", "vor|nehmen", "wünschen"}

PREPS = {"mit", "an", "von", "unter", "über", "für"}

def weak(v):
    b = v[:-2] if v.endswith("en") else v[:-1]
    e = "e" if re.search(r"[td]$|(ch|[^aeiouäöülrhmn])[mn]$", b) else ""
    t = b + ("t" if not e else "et")
    return [t, b + e + "te", ("" if v.endswith("ieren") else "ge") + b + e + "t"]

def simple(v):
    """er-Form, Vergangenheit, Mittelwort eines Zeitworts ohne abtrennbare Vorsilbe"""
    if v in STRONG: return STRONG[v]
    if v == "geraten": return ["gerät", "geriet", "geraten"]
    if v == "bereiten": return ["bereitet", "bereitete", "bereitet"]
    if v in GE: a = weak(v); return [a[0], a[1], a[2][2:]]
    m = None if v in SEEMS else INSEP.match(v)
    if m:
        a = simple(v[m.end():]); ge = a[2][2:] if a[2].startswith("ge") and not v[m.end():].endswith("ieren") else a[2]
        if v[m.end():] == "essen": ge = "gessen"
        return [m[0] + a[0], m[0] + a[1], m[0] + ge]
    return weak(v)

def imp(v, er):
    if v.endswith("werden"): return "werde"
    if v == "sein": return "sei"
    b = v[:-2] if v.endswith("en") else v[:-1]
    if re.search(r"i", er[-6:]) and "ei" not in er and re.search(r"e[^aeiou]*$", b) and not er.startswith(b):
        s = er if er.endswith("tt") or er.endswith("ilt") else er[:-1]
        return s
    if v.endswith("lassen"): return b
    return b + "e"

def forms(g):
    g = re.sub(r"\([^)]*\)", "", g).split(",")[0].strip()
    if g.startswith("="): return ""
    wem, g = g.startswith("~"), g.lstrip("~").strip()
    *phrase, last = g.split()
    pre = ""
    if last in PREPS: pre = last; *phrase, last = phrase                                       # „sich trennen von“
    sep, v = last.split("|") if "|" in last else ("", last)
    er, past, part = simple(v)
    refl = "sich" in phrase; phrase = [p for p in phrase if p != "sich"]
    pl = {"sein": "sind"}.get(v, v)
    ph = " ".join(phrase)
    key = ("sich " if refl else "") + (sep + "|" if sep else "") + v
    obj = "" if phrase and phrase[0] in ("einander", "miteinander") else "~" if wem or key in WEM else MIT.get(key, "" if refl else "…")
    if pre: obj = pre + (" ~" if pre in ("mit", "an", "von") else " …")
    s = ("sich3" if sep + "|" + v in SICH3 or v in SICH3 else "sich") if refl else ""
    rest = " ".join(x for x in (s, obj, ph, sep) if x)
    return f"{pl} {er} {past} {imp(v, er)} {(ph + ' ' if ph else '') + sep + part}|{rest}"
