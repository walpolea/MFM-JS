// src/mfm/ElementRegistry.ts
var e = class {
	static TYPES = /* @__PURE__ */ new Map();
	static GROUPS = /* @__PURE__ */ new Map();
	static registerType(e) {
		this.TYPES.set(e.name.toUpperCase(), e), (e.groups ?? ["Misc"]).forEach((t) => {
			this.GROUPS.has(t) || this.GROUPS.set(t, []);
			let n = this.GROUPS.get(t);
			this.GROUPS.set(t, [...n, e]);
		});
	}
	static getType(e) {
		return typeof e == "string" ? this.TYPES.get(e.toUpperCase()) : this.TYPES.get(e.name.toUpperCase());
	}
}, t = class t {
	static CREATOR(t, n = {}) {
		let r = { ...t }, i = (e = {}, t = {}) => {
			let i = {
				...r,
				...e
			}, a = {
				...n,
				...t
			};
			return a ? new i.class(i, a) : new i.class(i);
		};
		return r.CREATE = i, e.registerType({
			...r,
			CREATE: i
		}), i;
	}
	static UID = (e = 8) => Math.random().toString(36).slice(-e);
	TYPE;
	state;
	classes;
	constructor(e, t) {
		this.TYPE = e, this.classes = /* @__PURE__ */ new Set(), this.initializeState(t ?? void 0), this.classifyAs(this.TYPE), this.TYPE.classifications && this.TYPE.classifications.forEach((e) => {
			this.classifyAs(e);
		});
	}
	initializeState(e) {
		this.state = {}, this.wr("age", e.age ?? 0), this.wr("color", this.TYPE.color ?? 0xffffff), this.wr("uid", t.UID()), this.state = e ? {
			...this.state,
			...e
		} : { ...this.state };
	}
	behave(e) {
		this.state.age++;
	}
	rd(e) {
		return this.state[e];
	}
	wr(e, t) {
		this.state[e] = t;
	}
	classifyAs(e) {
		let t = typeof e == "string" ? e : e.name;
		this.classes.add(t.toUpperCase());
	}
	declassify(e) {
		if (!e) return;
		let t = typeof e == "string" ? e : e?.name;
		this.classes.delete(t.toUpperCase());
	}
	is(e) {
		if (Array.isArray(e)) return e.some((e) => {
			let t = typeof e == "string" ? e : e.name;
			return this.classes.has(t.toUpperCase());
		});
		let t = typeof e == "string" ? e : e.name;
		return this.classes.has(t.toUpperCase());
	}
	isCore(e) {
		return (typeof e == "string" ? e : e.name).toUpperCase() === this.TYPE.name.toUpperCase();
	}
}, n = class e extends t {
	static CREATE = e.CREATOR({
		name: "EMPTY",
		symbol: "EMT",
		class: e,
		color: 2763306,
		groups: ["MFM"]
	});
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.classifyAs("EMPTY");
	}
	behave(e) {
		super.behave(e);
	}
}, r = class e {
	static WINDOW_OFFSETS = [
		{
			x: 0,
			y: 0
		},
		{
			x: -1,
			y: 0
		},
		{
			x: 0,
			y: -1
		},
		{
			x: 0,
			y: 1
		},
		{
			x: 1,
			y: 0
		},
		{
			x: -1,
			y: -1
		},
		{
			x: -1,
			y: 1
		},
		{
			x: 1,
			y: -1
		},
		{
			x: 1,
			y: 1
		},
		{
			x: -2,
			y: 0
		},
		{
			x: 0,
			y: -2
		},
		{
			x: 0,
			y: 2
		},
		{
			x: 2,
			y: 0
		},
		{
			x: -2,
			y: -1
		},
		{
			x: -2,
			y: 1
		},
		{
			x: -1,
			y: -2
		},
		{
			x: -1,
			y: 2
		},
		{
			x: 1,
			y: -2
		},
		{
			x: 1,
			y: 2
		},
		{
			x: 2,
			y: -1
		},
		{
			x: 2,
			y: 1
		},
		{
			x: -3,
			y: 0
		},
		{
			x: 0,
			y: -3
		},
		{
			x: 0,
			y: 3
		},
		{
			x: 3,
			y: 0
		},
		{
			x: -2,
			y: -2
		},
		{
			x: -2,
			y: 2
		},
		{
			x: 2,
			y: -2
		},
		{
			x: 2,
			y: 2
		},
		{
			x: -3,
			y: -1
		},
		{
			x: -3,
			y: 1
		},
		{
			x: -1,
			y: -3
		},
		{
			x: -1,
			y: 3
		},
		{
			x: 1,
			y: -3
		},
		{
			x: 1,
			y: 3
		},
		{
			x: 3,
			y: -1
		},
		{
			x: 3,
			y: 1
		},
		{
			x: -4,
			y: 0
		},
		{
			x: 0,
			y: -4
		},
		{
			x: 0,
			y: 4
		},
		{
			x: 4,
			y: 0
		}
	];
	static RANDOM = (t = e.ALLADJACENT) => t[~~(t.length * Math.random())];
	static oneIn(e) {
		return e !== 0 && Math.random() * e < 1;
	}
	static ORIGIN = [0];
	static W = [1];
	static N = [2];
	static S = [3];
	static E = [4];
	static NW = [5];
	static SW = [6];
	static NE = [7];
	static SE = [8];
	static ADJACENT4WAY = [
		1,
		2,
		3,
		4
	];
	static DIAGONAL4WAY = [
		5,
		6,
		7,
		8
	];
	static ADJACENT8WAY = [...e.ADJACENT4WAY, ...e.DIAGONAL4WAY];
	static LAYER1 = [
		1,
		2,
		3,
		4
	];
	static LAYER2 = [
		5,
		6,
		7,
		8,
		9,
		10,
		11,
		12
	];
	static LAYER3 = [
		13,
		14,
		15,
		16,
		17,
		18,
		19,
		20,
		21,
		22,
		23,
		24
	];
	static LAYER4 = [
		25,
		26,
		27,
		28,
		29,
		30,
		31,
		32,
		33,
		34,
		35,
		36,
		37,
		38,
		39,
		40
	];
	static W_LINE = [
		1,
		9,
		21,
		37
	];
	static N_LINE = [
		2,
		10,
		22,
		38
	];
	static S_LINE = [
		3,
		11,
		23,
		39
	];
	static E_LINE = [
		4,
		12,
		24,
		40
	];
	static NW_LINE = [5, 25];
	static SW_LINE = [6, 26];
	static NE_LINE = [7, 27];
	static SE_LINE = [8, 28];
	static EQUATOR = [
		...e.ORIGIN,
		...e.W_LINE,
		...e.E_LINE
	];
	static PRIME_MERIDIAN = [
		...e.ORIGIN,
		...e.N_LINE,
		...e.S_LINE
	];
	static W_QUADRANT = [
		1,
		9,
		13,
		14,
		21,
		29,
		30,
		37
	];
	static N_QUADRANT = [
		2,
		10,
		15,
		17,
		22,
		31,
		33,
		38
	];
	static S_QUADRANT = [
		3,
		11,
		16,
		18,
		23,
		32,
		34,
		39
	];
	static E_QUADRANT = [
		4,
		12,
		19,
		20,
		24,
		35,
		36,
		40
	];
	static NW_QUADRANT = [
		5,
		13,
		15,
		25,
		29,
		31
	];
	static SW_QUADRANT = [
		6,
		14,
		16,
		26,
		30,
		32
	];
	static NE_QUADRANT = [
		7,
		17,
		19,
		27,
		33,
		35
	];
	static SE_QUADRANT = [
		8,
		18,
		20,
		28,
		34,
		36
	];
	static W_HEMISPHERE = Array.from(/* @__PURE__ */ new Set([
		...e.NW_QUADRANT,
		...e.W_LINE,
		...e.SW_QUADRANT
	])).sort((e, t) => e - t);
	static N_HEMISPHERE = Array.from(/* @__PURE__ */ new Set([
		...e.NW_QUADRANT,
		...e.N_LINE,
		...e.NE_QUADRANT
	])).sort((e, t) => e - t);
	static S_HEMISPHERE = Array.from(/* @__PURE__ */ new Set([
		...e.SW_QUADRANT,
		...e.S_LINE,
		...e.SE_QUADRANT
	])).sort((e, t) => e - t);
	static E_HEMISPHERE = Array.from(/* @__PURE__ */ new Set([
		...e.NE_QUADRANT,
		...e.E_LINE,
		...e.SE_QUADRANT
	])).sort((e, t) => e - t);
	static ALL = [
		0,
		1,
		2,
		3,
		4,
		5,
		6,
		7,
		8,
		9,
		10,
		11,
		12,
		13,
		14,
		15,
		16,
		17,
		18,
		19,
		20,
		21,
		22,
		23,
		24,
		25,
		26,
		27,
		28,
		29,
		30,
		31,
		32,
		33,
		34,
		35,
		36,
		37,
		38,
		39,
		40
	];
	static ALLADJACENT = [
		1,
		2,
		3,
		4,
		5,
		6,
		8,
		7,
		9,
		10,
		11,
		12,
		13,
		14,
		15,
		16,
		17,
		18,
		19,
		20,
		21,
		22,
		23,
		24,
		25,
		26,
		27,
		28,
		29,
		30,
		31,
		32,
		33,
		34,
		35,
		36,
		37,
		38,
		39,
		40
	];
	static OPPOSITES = [
		0,
		4,
		3,
		2,
		1,
		8,
		7,
		6,
		5,
		12,
		11,
		10,
		9,
		20,
		19,
		18,
		17,
		16,
		15,
		14,
		13,
		24,
		23,
		22,
		21,
		28,
		27,
		26,
		25,
		36,
		35,
		34,
		33,
		32,
		31,
		30,
		29,
		40,
		39,
		38,
		37
	];
	static X_REFLECTION = [
		0,
		1,
		3,
		2,
		4,
		6,
		5,
		8,
		7,
		9,
		11,
		10,
		12,
		14,
		13,
		16,
		15,
		18,
		17,
		20,
		19,
		21,
		23,
		22,
		24,
		26,
		25,
		28,
		27,
		30,
		29,
		32,
		31,
		34,
		33,
		36,
		35,
		37,
		39,
		38,
		40
	];
	static Y_REFLECTION = [
		0,
		4,
		2,
		3,
		1,
		7,
		8,
		5,
		6,
		12,
		10,
		11,
		9,
		19,
		20,
		17,
		18,
		15,
		16,
		13,
		14,
		24,
		22,
		23,
		21,
		27,
		28,
		25,
		26,
		35,
		36,
		33,
		34,
		31,
		32,
		29,
		30,
		40,
		38,
		39,
		37
	];
	static XY_REFLECTION = e.OPPOSITES;
	static SUBSETS = (/* @__PURE__ */ new Map()).set("4way", e.ADJACENT4WAY).set("8way", e.ADJACENT8WAY).set("all", e.ALL);
	origin;
	window;
	offsetOrigin = 0;
	constructor(e, t) {
		e && this.makeWindow(e, t);
	}
	makeWindow(t, n) {
		this.origin = t.getSiteByCoordinate(n), this.window = Array(41);
		let r, i, a = e.WINDOW_OFFSETS.length;
		for (let o = 0; o < a; o++) r = e.WINDOW_OFFSETS[o], i = t.getSiteByCoordinate(this.offsetFromOrigin(n, r)), this.window[o] = i;
	}
	offsetFromOrigin(e, t) {
		return {
			y: e.y + t.y,
			x: e.x + t.x
		};
	}
	getSite(e) {
		return this.window[e] ?? void 0;
	}
	getSites(e) {
		return e.map((e) => this.window[e] ?? void 0);
	}
	filter(e, t = void 0, n = !1) {
		let r = this.getSubsetIndexes(e);
		return !t && !n ? r : (t && (r = this.filterByType(r, t)), n ? [this.random(r)] : r);
	}
	randomOfType(e, t) {
		return this.random(this.filterByType(e, t));
	}
	random(e) {
		let t = e[~~(Math.random() * e.length)];
		return this.getSite(t) ? t : void 0;
	}
	filterByType(e, t) {
		return e.filter((e) => {
			let n = this.getSite(e);
			return !!(n && n.atom.is(t));
		});
	}
	getSubsetIndexes(e) {
		return e ? e.map((e) => {
			if (this.window[e]) return e;
		}) : [];
	}
	exists(e) {
		return !!this.getSite(e);
	}
	is(e = 0, t) {
		let n = !1, r;
		return r = typeof e == "number" ? this.getSite(e) : e, r ? (n = Array.isArray(t) ? !!t.filter((e) => r.atom.is(e)).length : r.atom.is(t), n) : !1;
	}
	any(e, t) {
		return Array.isArray(e) || (e = [e]), this.howMany(e, t) > 0;
	}
	all(e, t) {
		return Array.isArray(e) || (e = [e]), this.howMany(e, t) === e.length;
	}
	howMany(e, t) {
		return this.filter(e, t, !1).length;
	}
	selfIs(e) {
		return this.is(0, e);
	}
	move(e, t = void 0, r = 0) {
		let i = this.getSite(e), a = this.getSite(r);
		return i && a ? (i.atom = a.atom, a.atom = t || n.CREATE(), !0) : !1;
	}
	swap(e, t = 0) {
		let n = this.getSite(e), r = this.getSite(t);
		return n && r ? ([n.atom, r.atom] = [r.atom, n.atom], !0) : !1;
	}
	replace(e, t) {
		let n = this.getSite(e);
		return n ? (n.atom = t, !0) : !1;
	}
	mutate(e, t, n = [{}, {}]) {
		let r = this.getSite(e);
		return r ? (r.atom = t(...n), !0) : !1;
	}
	mutateMany(e, t, n = [{}, {}]) {
		e.forEach((e) => {
			this.mutate(e, t, n);
		});
	}
	destroy(e = 0) {
		return this.mutate(e, n.CREATE);
	}
	shuffleSites(e) {
		for (var t = e.length, n, r; t !== 0;) r = Math.floor(Math.random() * t), --t, n = e[t], e[t] = e[r], e[r] = n;
		return e;
	}
}, i = class {
	location;
	id;
	atom;
	baseAtom;
	ew;
	constructor(e) {
		this.location = e, this.id = this.location.id, this.create();
	}
	create() {
		this.atom = n.CREATE(), this.baseAtom = n.CREATE();
	}
	swapAtoms(e) {
		return [this.atom, e.atom] = [e.atom, this.atom], !0;
	}
	mutate(e) {
		this.atom = e;
	}
	mutateBase(e) {
		this.baseAtom = e;
	}
}, a = class e {
	static CoordinateToId(e) {
		return `${e.y}:${e.x}`;
	}
	static IdToCoordinate(e) {
		let [t, n] = e.split(":");
		return {
			y: +t,
			x: +n
		};
	}
	static fromCoordinate(t) {
		return new e(e.CoordinateToId(t));
	}
	static fromId(t) {
		return new e(t);
	}
	id;
	coordinate;
	constructor(t) {
		this.id = t, this.coordinate = e.IdToCoordinate(this.id);
	}
}, o = class {
	width;
	height;
	sites;
	sitesArray;
	rands;
	cur = 0;
	isRunning = !1;
	constructor(e = 1, t = 1) {
		this.width = e, this.height = t, this.create(), this.seedRandoms();
	}
	seedRandoms() {
		this.rands = [];
		var e = /* @__PURE__ */ new Uint32Array(16e3);
		crypto.getRandomValues(e);
		for (var t = 0; t < e.length; t++) this.rands.push(e[t] % (this.width * this.height));
	}
	getSiteByCoordinate(e) {
		return this.sites.get(a.CoordinateToId(e));
	}
	getSiteById(e) {
		return this.sites.get(e);
	}
	getRandomSite() {
		return this.sites.get(`${~~(Math.random() * this.height)}:${~~(Math.random() * this.width)}`);
	}
	getRandomSiteSeeded() {
		return this.cur > 15998 && (this.seedRandoms(), this.cur = 0), this.cur++, this.sitesArray[this.rands[this.cur]];
	}
	getRandomSiteInRange(e) {
		return this.sites.get(`${~~(Math.random() * (e[1] - e[0])) + e[0]}:${~~(Math.random() * (e[3] - e[2])) + e[2]}`);
	}
	getRandomSiteInRangeSeeded(e) {
		return this.cur > 15997 && (this.seedRandoms(), this.cur = 0), this.cur++, this.sites.get(`${this.rands[this.cur] % (e[1] - e[0]) + e[0]}:${this.rands[this.cur + 1] % (e[3] - e[2]) + e[2]}`);
	}
	create() {
		this.sites = /* @__PURE__ */ new Map();
		for (let e = 0; e < this.width; e++) for (let t = 0; t < this.height; t++) {
			let n = a.fromId(`${t}:${e}`);
			this.sites.set(n.id, new i(n));
		}
		this.sites.forEach((e) => {
			e.ew = new r(this, e.location.coordinate);
		}), this.sitesArray = Array.from(this.sites.values());
	}
	add(e, t = 0, n = 0) {
		if (t >= 0 && n >= 0 && t < this.width && n < this.height) {
			let r = e(), i = this.getSiteByCoordinate({
				x: t,
				y: n
			});
			i && (i.atom = r);
		}
	}
	exportAtoms() {
		let e = {};
		return Array.from(this.sites.values()).filter((e) => !e.atom.is("EMPTY")).forEach((t) => {
			e[t.atom.TYPE.name] || (e[t.atom.TYPE.name] = `${t.atom.TYPE.name}`), e[t.atom.TYPE.name] += `-${t.location.coordinate.x}x${t.location.coordinate.y}`;
		}), console.log(e), Object.values(e);
	}
	clear(e = void 0) {
		e ? this.sites.forEach((t) => {
			t.atom.is(e) && t.mutate(n.CREATE());
		}) : this.sites.forEach((e) => {
			e.mutate(n.CREATE());
		});
	}
}, s = class e {
	static VIRTUAL_WINDOW_OFFSETS = [
		{
			x: 0,
			y: 0
		},
		{
			x: -1,
			y: 0
		},
		{
			x: 0,
			y: -1
		},
		{
			x: 0,
			y: 1
		},
		{
			x: 1,
			y: 0
		},
		{
			x: -1,
			y: -1
		},
		{
			x: -1,
			y: 1
		},
		{
			x: 1,
			y: -1
		},
		{
			x: 1,
			y: 1
		},
		{
			x: -2,
			y: 0
		},
		{
			x: 0,
			y: -2
		},
		{
			x: 0,
			y: 2
		},
		{
			x: 2,
			y: 0
		},
		{
			x: -2,
			y: -1
		},
		{
			x: -2,
			y: 1
		},
		{
			x: -1,
			y: -2
		},
		{
			x: -1,
			y: 2
		},
		{
			x: 1,
			y: -2
		},
		{
			x: 1,
			y: 2
		},
		{
			x: 2,
			y: -1
		},
		{
			x: 2,
			y: 1
		},
		{
			x: -3,
			y: 0
		},
		{
			x: 0,
			y: -3
		},
		{
			x: 0,
			y: 3
		},
		{
			x: 3,
			y: 0
		},
		{
			x: -2,
			y: -2
		},
		{
			x: -2,
			y: 2
		},
		{
			x: 2,
			y: -2
		},
		{
			x: 2,
			y: 2
		},
		{
			x: -3,
			y: -1
		},
		{
			x: -3,
			y: 1
		},
		{
			x: -1,
			y: -3
		},
		{
			x: -1,
			y: 3
		},
		{
			x: 1,
			y: -3
		},
		{
			x: 1,
			y: 3
		},
		{
			x: 3,
			y: -1
		},
		{
			x: 3,
			y: 1
		},
		{
			x: -4,
			y: 0
		},
		{
			x: 0,
			y: -4
		},
		{
			x: 0,
			y: 4
		},
		{
			x: 4,
			y: 0
		},
		{
			x: -3,
			y: -2
		},
		{
			x: -3,
			y: 2
		},
		{
			x: -2,
			y: -3
		},
		{
			x: -2,
			y: 3
		},
		{
			x: 2,
			y: -3
		},
		{
			x: 2,
			y: 3
		},
		{
			x: 3,
			y: -2
		},
		{
			x: 3,
			y: 2
		},
		{
			x: -4,
			y: -1
		},
		{
			x: -4,
			y: 1
		},
		{
			x: -1,
			y: -4
		},
		{
			x: -1,
			y: 4
		},
		{
			x: 1,
			y: -4
		},
		{
			x: 1,
			y: 4
		},
		{
			x: 4,
			y: -1
		},
		{
			x: 4,
			y: 1
		},
		{
			x: -5,
			y: 0
		},
		{
			x: 0,
			y: -5
		},
		{
			x: 0,
			y: 5
		},
		{
			x: 5,
			y: 0
		},
		{
			x: -3,
			y: -3
		},
		{
			x: -3,
			y: 3
		},
		{
			x: 3,
			y: -3
		},
		{
			x: 3,
			y: 3
		},
		{
			x: -4,
			y: -2
		},
		{
			x: -4,
			y: 2
		},
		{
			x: -2,
			y: -4
		},
		{
			x: -2,
			y: 4
		},
		{
			x: 2,
			y: -4
		},
		{
			x: 2,
			y: 4
		},
		{
			x: 4,
			y: -2
		},
		{
			x: 4,
			y: 2
		},
		{
			x: -5,
			y: -1
		},
		{
			x: -5,
			y: 1
		},
		{
			x: -1,
			y: -5
		},
		{
			x: -1,
			y: 5
		},
		{
			x: 1,
			y: -5
		},
		{
			x: 1,
			y: 5
		},
		{
			x: 5,
			y: -1
		},
		{
			x: 5,
			y: 1
		},
		{
			x: -6,
			y: 0
		},
		{
			x: 0,
			y: -6
		},
		{
			x: 0,
			y: 6
		},
		{
			x: 6,
			y: 0
		},
		{
			x: -4,
			y: -3
		},
		{
			x: -4,
			y: 3
		},
		{
			x: -3,
			y: -4
		},
		{
			x: -3,
			y: 4
		},
		{
			x: 3,
			y: -4
		},
		{
			x: 3,
			y: 4
		},
		{
			x: 4,
			y: -3
		},
		{
			x: 4,
			y: 3
		},
		{
			x: -5,
			y: -2
		},
		{
			x: -5,
			y: 2
		},
		{
			x: -2,
			y: -5
		},
		{
			x: -2,
			y: 5
		},
		{
			x: 2,
			y: -5
		},
		{
			x: 2,
			y: 5
		},
		{
			x: 5,
			y: -2
		},
		{
			x: 5,
			y: 2
		},
		{
			x: -6,
			y: -1
		},
		{
			x: -6,
			y: 1
		},
		{
			x: -1,
			y: -6
		},
		{
			x: -1,
			y: 6
		},
		{
			x: 1,
			y: -6
		},
		{
			x: 1,
			y: 6
		},
		{
			x: 6,
			y: -1
		},
		{
			x: 6,
			y: 1
		},
		{
			x: -7,
			y: 0
		},
		{
			x: 0,
			y: -7
		},
		{
			x: 0,
			y: 7
		},
		{
			x: 7,
			y: 0
		},
		{
			x: -4,
			y: -4
		},
		{
			x: -4,
			y: 4
		},
		{
			x: 4,
			y: -4
		},
		{
			x: 4,
			y: 4
		},
		{
			x: -5,
			y: -3
		},
		{
			x: -5,
			y: 3
		},
		{
			x: -3,
			y: -5
		},
		{
			x: -3,
			y: 5
		},
		{
			x: 3,
			y: -5
		},
		{
			x: 3,
			y: 5
		},
		{
			x: 5,
			y: -3
		},
		{
			x: 5,
			y: 3
		},
		{
			x: -6,
			y: -2
		},
		{
			x: -6,
			y: 2
		},
		{
			x: -2,
			y: -6
		},
		{
			x: -2,
			y: 6
		},
		{
			x: 2,
			y: -6
		},
		{
			x: 2,
			y: 6
		},
		{
			x: 6,
			y: -2
		},
		{
			x: 6,
			y: 2
		},
		{
			x: -7,
			y: -1
		},
		{
			x: -7,
			y: 1
		},
		{
			x: -1,
			y: -7
		},
		{
			x: -1,
			y: 7
		},
		{
			x: 1,
			y: -7
		},
		{
			x: 1,
			y: 7
		},
		{
			x: 7,
			y: -1
		},
		{
			x: 7,
			y: 1
		},
		{
			x: -8,
			y: 0
		},
		{
			x: 0,
			y: -8
		},
		{
			x: 0,
			y: 8
		},
		{
			x: 8,
			y: 0
		}
	];
	static VIRTUAL_WINDOW_OFFSETS_MAP = new Map(e.VIRTUAL_WINDOW_OFFSETS.map((e, t) => [a.CoordinateToId(e), t]));
	static ORIENTATIONS = r.ALL.map((t) => e.CREATE_VIRTUAL_TO_EW_MAP(t));
	static REVERSE_ORIENTATIONS = r.ALL.map((t) => e.CREATE_EW_TO_VIRTUAL_MAP(t));
	static CREATE_EW_TO_VIRTUAL_MAP(t) {
		let n = r.WINDOW_OFFSETS[t], i = /* @__PURE__ */ new Map();
		for (let t = 0; t < r.WINDOW_OFFSETS.length; t++) {
			let o = r.WINDOW_OFFSETS[t], s = {
				x: o.x - n.x,
				y: o.y - n.y
			}, c = a.CoordinateToId(s);
			i.set(t, e.VIRTUAL_WINDOW_OFFSETS_MAP.get(c));
		}
		return i;
	}
	static CREATE_VIRTUAL_TO_EW_MAP(t) {
		let n = r.WINDOW_OFFSETS[t], i = /* @__PURE__ */ new Map();
		for (let t = 0; t < r.WINDOW_OFFSETS.length; t++) {
			let o = r.WINDOW_OFFSETS[t], s = {
				x: o.x - n.x,
				y: o.y - n.y
			}, c = a.CoordinateToId(s);
			i.set(e.VIRTUAL_WINDOW_OFFSETS_MAP.get(c), t);
		}
		return i;
	}
	static getOrientedSite(t, n, r) {
		return r.getSite(e.ORIENTATIONS[t].get(n));
	}
	static getOrientedSites(t, n, r) {
		return n.map((n) => e.getOrientedSite(t, n, r)).filter((e) => e);
	}
	static getOrientedSiteIndex(t, n) {
		return e.ORIENTATIONS[t].get(n);
	}
	static getOrientedSiteIndexes(t, n) {
		return n.map((n) => e.getOrientedSiteIndex(t, n)).filter((e) => e);
	}
	static getVirtualIndex(t, n) {
		return e.REVERSE_ORIENTATIONS[t].get(n);
	}
	static getVirtualIndexes(t, n) {
		return n.map((n) => e.getVirtualIndex(t, n)).filter((e) => e);
	}
}, c = class {
	static CAPABILITIES = /* @__PURE__ */ new Map();
	static registerCapability(e) {
		this.CAPABILITIES.set(e.name.toUpperCase(), e);
	}
	static getCapability(e) {
		return typeof e == "string" ? this.CAPABILITIES.get(e.toUpperCase()) : this.CAPABILITIES.get(e.name.toUpperCase());
	}
}, l = class e {
	static RANDOM = (t = e.DIRECTIONS) => t[~~(t.length * Math.random())];
	static NORTH = "N";
	static SOUTH = "S";
	static EAST = "E";
	static WEST = "W";
	static NORTHWEST = "NW";
	static NORTHEAST = "NE";
	static SOUTHWEST = "SW";
	static SOUTHEAST = "SE";
	static NORTHNORTHWEST = "NNW";
	static WESTNORTHWEST = "WNW";
	static NORTHNORTHEAST = "NNE";
	static EASTNORTHEAST = "ENE";
	static SOUTHSOUTHWEST = "SSW";
	static WESTWOUTHWEST = "WSW";
	static SOUTHSOUTHEAST = "SSE";
	static EASTSOUTHEAST = "ESE";
	static DIRECTIONS_PRIMARY = [
		"N",
		"E",
		"S",
		"W"
	];
	static DIRECTIONS_SECONDARY = [
		"NW",
		"NE",
		"SW",
		"SE"
	];
	static DIRECTIONS_TERTIARY = [
		"NNW",
		"WNW",
		"SSW",
		"WSW",
		"NNE",
		"ENE",
		"SSE",
		"ESE"
	];
	static DIRECTIONS = [
		...e.DIRECTIONS_PRIMARY,
		...e.DIRECTIONS_SECONDARY,
		...e.DIRECTIONS_TERTIARY
	];
	static W_LINE = [
		1,
		9,
		21,
		37
	];
	static N_LINE = [
		2,
		10,
		22,
		38
	];
	static S_LINE = [
		3,
		11,
		23,
		39
	];
	static E_LINE = [
		4,
		12,
		24,
		40
	];
	static NW_LINE = [5, 25];
	static SW_LINE = [6, 26];
	static NE_LINE = [7, 27];
	static SE_LINE = [8, 28];
	static WNW_LINE = [13, 29];
	static NNW_LINE = [15, 31];
	static NNE_LINE = [17, 33];
	static ENE_LINE = [19, 35];
	static WSW_LINE = [14, 30];
	static SSW_LINE = [16, 32];
	static SSE_LINE = [18, 34];
	static ESE_LINE = [20, 36];
	static W_QUADRANT = [
		1,
		9,
		13,
		14,
		21,
		29,
		30,
		37
	];
	static N_QUADRANT = [
		2,
		10,
		15,
		17,
		22,
		31,
		33,
		38
	];
	static S_QUADRANT = [
		3,
		11,
		16,
		18,
		23,
		32,
		34,
		39
	];
	static E_QUADRANT = [
		4,
		12,
		19,
		20,
		24,
		35,
		36,
		40
	];
	static NW_QUADRANT = [
		5,
		13,
		15,
		25,
		29,
		31
	];
	static SW_QUADRANT = [
		6,
		14,
		16,
		26,
		30,
		32
	];
	static NE_QUADRANT = [
		7,
		17,
		19,
		27,
		33,
		35
	];
	static SE_QUADRANT = [
		8,
		18,
		20,
		28,
		34,
		36
	];
	static NNW_QUADRANT = [
		5,
		15,
		25,
		31
	];
	static WNW_QUADRANT = [
		5,
		13,
		25,
		29
	];
	static SSW_QUADRANT = [
		6,
		16,
		26,
		32
	];
	static WSW_QUADRANT = [
		6,
		14,
		26,
		30
	];
	static NNE_QUADRANT = [
		7,
		17,
		27,
		33
	];
	static ENE_QUADRANT = [
		7,
		19,
		27,
		35
	];
	static SSE_QUADRANT = [
		8,
		18,
		28,
		34
	];
	static ESE_QUADRANT = [
		8,
		20,
		28,
		36
	];
	static DIRMAP_CLOCKWISE_PRIMARY = /* @__PURE__ */ new Map([
		["E", "S"],
		["S", "W"],
		["W", "N"],
		["N", "E"]
	]);
	static DIRMAP_COUNTERCLOCKWISE_PRIMARY = /* @__PURE__ */ new Map([
		["E", "N"],
		["N", "W"],
		["W", "S"],
		["S", "E"]
	]);
	static DIRMAP_CLOCKWISE_SECONDARY = /* @__PURE__ */ new Map([
		["E", "SE"],
		["SE", "S"],
		["S", "SW"],
		["SW", "W"],
		["W", "NW"],
		["NW", "N"],
		["N", "NE"],
		["NE", "E"]
	]);
	static DIRMAP_COUNTERCLOCKWISE_SECONDARY = /* @__PURE__ */ new Map([
		["E", "NE"],
		["NE", "N"],
		["N", "NW"],
		["NW", "W"],
		["W", "SW"],
		["SW", "S"],
		["S", "SE"],
		["SE", "E"]
	]);
	static DIRMAP_CLOCKWISE_ALL = /* @__PURE__ */ new Map([
		["E", "ESE"],
		["ESE", "SE"],
		["SE", "SSE"],
		["SSE", "S"],
		["S", "SSW"],
		["SSW", "SW"],
		["SW", "WSW"],
		["WSW", "W"],
		["W", "WNW"],
		["WNW", "NW"],
		["NW", "NNW"],
		["NNW", "N"],
		["N", "NNE"],
		["NNE", "NE"],
		["NE", "ENE"],
		["ENE", "E"]
	]);
	static DIRMAP_COUNTERCLOCKWISE_ALL = /* @__PURE__ */ new Map([
		["E", "ENE"],
		["ENE", "NE"],
		["NE", "NNE"],
		["NNE", "N"],
		["N", "NNW"],
		["NNW", "NW"],
		["NW", "WNW"],
		["WNW", "W"],
		["W", "WSW"],
		["WSW", "SW"],
		["SW", "SSW"],
		["SSW", "S"],
		["S", "SSE"],
		["SSE", "SE"],
		["SE", "ESE"],
		["ESE", "E"]
	]);
	static DIRMAP_REVERSE = /* @__PURE__ */ new Map([
		["E", "W"],
		["W", "E"],
		["S", "N"],
		["N", "S"],
		["NW", "SE"],
		["SE", "NW"],
		["NE", "SW"],
		["SW", "NE"],
		["ENE", "WSW"],
		["WSW", "ENE"],
		["NNE", "SSW"],
		["SSW", "NNE"],
		["NNW", "SSE"],
		["SSE", "NNW"],
		["WNW", "ESE"],
		["ESE", "WNW"]
	]);
	static DIRECTIONS_INDEX_MAP = /* @__PURE__ */ new Map([
		["W", 1],
		["N", 2],
		["S", 3],
		["E", 4],
		["NW", 5],
		["SW", 6],
		["NE", 7],
		["SE", 8],
		["WNW", 13],
		["WSW", 14],
		["NNW", 15],
		["SSW", 16],
		["NNE", 17],
		["SSE", 18],
		["ENE", 19],
		["ESE", 20]
	]);
	static DIRECTIONS_FRONT_MAP = /* @__PURE__ */ new Map([
		["W", e.W_LINE],
		["N", e.N_LINE],
		["S", e.S_LINE],
		["E", e.E_LINE],
		["NW", e.NW_LINE],
		["SW", e.SW_LINE],
		["NE", e.NE_LINE],
		["SE", e.SE_LINE],
		["WNW", e.WNW_LINE],
		["NNW", e.NNW_LINE],
		["NNE", e.NNE_LINE],
		["ENE", e.ENE_LINE],
		["WSW", e.WSW_LINE],
		["SSW", e.SSW_LINE],
		["SSE", e.SSE_LINE],
		["ESE", e.ESE_LINE]
	]);
	static DIRECTIONS_FRONT_QUADRANT_MAP = /* @__PURE__ */ new Map([
		["W", e.W_QUADRANT],
		["N", e.N_QUADRANT],
		["S", e.S_QUADRANT],
		["E", e.E_QUADRANT],
		["NW", e.NW_QUADRANT],
		["SW", e.SW_QUADRANT],
		["NE", e.NE_QUADRANT],
		["SE", e.SE_QUADRANT],
		["WNW", e.WNW_QUADRANT],
		["NNW", e.NNW_QUADRANT],
		["NNE", e.NNE_QUADRANT],
		["ENE", e.ENE_QUADRANT],
		["WSW", e.WSW_QUADRANT],
		["SSW", e.SSW_QUADRANT],
		["SSE", e.SSE_QUADRANT],
		["ESE", e.ESE_QUADRANT]
	]);
	static DIRECTIONS_BEHIND_MAP = /* @__PURE__ */ new Map([
		["W", e.E_LINE],
		["N", e.S_LINE],
		["S", e.N_LINE],
		["E", e.W_LINE],
		["NW", e.SE_LINE],
		["SW", e.NE_LINE],
		["NE", e.SW_LINE],
		["SE", e.NW_LINE],
		["WNW", e.ESE_LINE],
		["NNW", e.SSE_LINE],
		["NNE", e.SSW_LINE],
		["ENE", e.WSW_LINE],
		["WSW", e.ENE_LINE],
		["SSW", e.NNE_LINE],
		["SSE", e.NNW_LINE],
		["ESE", e.WNW_LINE]
	]);
	static DIRECTIONS_BEHIND_QUADRANT_MAP = /* @__PURE__ */ new Map([
		["W", e.E_QUADRANT],
		["N", e.S_QUADRANT],
		["S", e.N_QUADRANT],
		["E", e.W_QUADRANT],
		["NW", e.SE_QUADRANT],
		["SW", e.NE_QUADRANT],
		["NE", e.SW_QUADRANT],
		["SE", e.NW_QUADRANT],
		["WNW", e.ESE_QUADRANT],
		["NNW", e.SSE_QUADRANT],
		["NNE", e.SSW_QUADRANT],
		["ENE", e.WSW_QUADRANT],
		["WSW", e.ENE_QUADRANT],
		["SSW", e.NNE_QUADRANT],
		["SSE", e.NNW_QUADRANT],
		["ESE", e.WNW_QUADRANT]
	]);
	static DIRECTIONS_LEFT_MAP = /* @__PURE__ */ new Map([
		["W", e.S_LINE],
		["N", e.W_LINE],
		["S", e.E_LINE],
		["E", e.N_LINE],
		["NW", e.SW_LINE],
		["SW", e.SE_LINE],
		["NE", e.NW_LINE],
		["SE", e.NE_LINE],
		["WNW", e.SSW_LINE],
		["NNW", e.WSW_LINE],
		["NNE", e.WNW_LINE],
		["ENE", e.NNW_LINE],
		["WSW", e.SSE_LINE],
		["SSW", e.ESE_LINE],
		["SSE", e.ENE_LINE],
		["ESE", e.NNE_LINE]
	]);
	static DIRECTIONS_LEFT_QUADRANT_MAP = /* @__PURE__ */ new Map([
		["W", e.S_QUADRANT],
		["N", e.W_QUADRANT],
		["S", e.E_QUADRANT],
		["E", e.N_QUADRANT],
		["NW", e.SW_QUADRANT],
		["SW", e.SE_QUADRANT],
		["NE", e.NW_QUADRANT],
		["SE", e.NE_QUADRANT],
		["WNW", e.SSW_QUADRANT],
		["NNW", e.WSW_QUADRANT],
		["NNE", e.WNW_QUADRANT],
		["ENE", e.NNW_QUADRANT],
		["WSW", e.SSE_QUADRANT],
		["SSW", e.ESE_QUADRANT],
		["SSE", e.ENE_QUADRANT],
		["ESE", e.NNE_QUADRANT]
	]);
	static DIRECTIONS_RIGHT_MAP = /* @__PURE__ */ new Map([
		["W", e.N_LINE],
		["N", e.E_LINE],
		["S", e.W_LINE],
		["E", e.S_LINE],
		["NW", e.SE_LINE],
		["SW", e.NE_LINE],
		["NE", e.SE_LINE],
		["SE", e.NW_LINE],
		["WNW", e.ESE_LINE],
		["NNW", e.SSE_LINE],
		["NNE", e.SSW_LINE],
		["ENE", e.WSW_LINE],
		["WSW", e.ENE_LINE],
		["SSW", e.NNE_LINE],
		["SSE", e.NNW_LINE],
		["ESE", e.WNW_LINE]
	]);
	static DIRECTIONS_RIGHT_QUADRANT_MAP = /* @__PURE__ */ new Map([
		["W", e.N_QUADRANT],
		["N", e.E_QUADRANT],
		["S", e.W_QUADRANT],
		["E", e.S_QUADRANT],
		["NW", e.NE_QUADRANT],
		["SW", e.NW_QUADRANT],
		["NE", e.SE_QUADRANT],
		["SE", e.SW_QUADRANT],
		["WNW", e.ESE_QUADRANT],
		["NNW", e.SSE_QUADRANT],
		["NNE", e.SSW_QUADRANT],
		["ENE", e.WSW_QUADRANT],
		["WSW", e.ENE_QUADRANT],
		["SSW", e.NNE_QUADRANT],
		["SSE", e.NNW_QUADRANT],
		["ESE", e.WNW_QUADRANT]
	]);
	static INDEX_DIRECTION_MAP = /* @__PURE__ */ new Map([
		[1, "W"],
		[2, "N"],
		[3, "S"],
		[4, "E"],
		[5, "NW"],
		[6, "SW"],
		[7, "NE"],
		[8, "SE"],
		[9, "W"],
		[10, "N"],
		[11, "S"],
		[12, "E"],
		[13, "WNW"],
		[14, "WSW"],
		[15, "NNW"],
		[16, "SSW"],
		[17, "NNE"],
		[18, "SSE"],
		[19, "ENE"],
		[20, "ESE"],
		[21, "W"],
		[22, "N"],
		[23, "S"],
		[24, "E"],
		[25, "NW"],
		[26, "SW"],
		[27, "NE"],
		[28, "SE"],
		[29, "WNW"],
		[30, "WSW"],
		[31, "NNW"],
		[32, "SSW"],
		[33, "NNE"],
		[34, "SSE"],
		[35, "ENE"],
		[36, "ESE"],
		[37, "W"],
		[38, "N"],
		[39, "S"],
		[40, "E"]
	]);
	static directionToIndex(t, n = !1) {
		return e.DIRECTIONS_INDEX_MAP.get(t);
	}
	static indexToDirection(t, n = !1) {
		return e.INDEX_DIRECTION_MAP.get(t);
	}
	static getDirectionalMove(t, n = !1) {
		return !n && t.length == 2 ? t = t.split("")[Math.random() * t.length | 0] : t.length > 2 && (t = r.oneIn(2) ? t.substr(0, 1) : t.substr(1)), e.DIRECTIONS_INDEX_MAP.get(t);
	}
	static nextDirection(e, t) {
		return t.get(e);
	}
	static reverse(t) {
		return e.DIRMAP_REVERSE.get(t);
	}
	static turnLeft(t) {
		return e.veerLeft(e.veerLeft(t));
	}
	static veerLeft(t) {
		return e.slightLeft(e.slightLeft(t));
	}
	static slightLeft(t) {
		return e.nextDirection(t, e.DIRMAP_COUNTERCLOCKWISE_ALL);
	}
	static turnRight(t) {
		return e.veerRight(e.veerRight(t));
	}
	static veerRight(t) {
		return e.slightRight(e.slightRight(t));
	}
	static slightRight(t) {
		return e.nextDirection(t, e.DIRMAP_CLOCKWISE_ALL);
	}
	static getInFront(t, n = !1) {
		return n ? e.DIRECTIONS_FRONT_QUADRANT_MAP.get(t) : e.DIRECTIONS_FRONT_MAP.get(t);
	}
	static getBehind(t, n = !1) {
		return n ? e.DIRECTIONS_BEHIND_QUADRANT_MAP.get(t) : e.DIRECTIONS_BEHIND_MAP.get(t);
	}
	static getLeft(t, n = !1) {
		return n ? e.DIRECTIONS_LEFT_QUADRANT_MAP.get(t) : e.DIRECTIONS_LEFT_MAP.get(t);
	}
	static getRight(t, n = !1) {
		return n ? e.DIRECTIONS_RIGHT_QUADRANT_MAP.get(t) : e.DIRECTIONS_RIGHT_MAP.get(t);
	}
	static slightRandom(e) {
		return r.oneIn(2) ? this.slightRight(e) : this.slightLeft(e);
	}
	static veerRandom(e) {
		return r.oneIn(2) ? this.veerRight(e) : this.veerLeft(e);
	}
	static turnRandom(e) {
		return r.oneIn(2) ? this.turnRight(e) : this.turnLeft(e);
	}
	static mapPath(t, n = 0) {
		let r = n, i = [];
		for (let n = 0; n < t.length; n++) {
			let a = s.getOrientedSiteIndex(r, e.getDirectionalMove(t[n]));
			if (!a) break;
			a !== r && (i.push(a), r = a);
		}
		return i;
	}
	static getDestinationFromPath(t, n = 0) {
		let r = e.mapPath(t, n);
		return r[r.length - 1];
	}
}, u = class {
	static NAME = "WAYFINDING";
	static REVERSE(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", l.reverse(t));
	}
	static SLIGHT_LEFT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", l.slightLeft(t));
	}
	static VEER_LEFT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", l.veerLeft(t));
	}
	static TURN_LEFT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", l.turnLeft(t));
	}
	static SLIGHT_RIGHT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", l.slightRight(t));
	}
	static VEER_RIGHT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", l.veerRight(t));
	}
	static TURN_RIGHT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", l.turnRight(t));
	}
	static SLIGHT_RANDOMLY(e) {
		r.oneIn(2) ? this.SLIGHT_LEFT(e) : this.SLIGHT_RIGHT(e);
	}
	static VEER_RANDOMLY(e) {
		r.oneIn(2) ? this.VEER_LEFT(e) : this.VEER_RIGHT(e);
	}
	static TURN_RANDOMLY(e) {
		r.oneIn(2), this.TURN_RIGHT(e);
	}
	static SET_DIRECTION(e, t) {
		e.wr("heading", t);
	}
	static MOVE_IN_DIRECTION(e, t, r, i = "EMPTY", a = n.CREATE()) {
		typeof r == "string" && (r = [r]);
		let o = r.map((e) => l.getDirectionalMove(e, !0));
		if (!o.length) return !1;
		for (let n of o) if (i === "ANY" || e.is(n, i)) {
			let r = e.move(n, a);
			return r && t.wr("location", n), r;
		}
	}
	static MOVE_DIRECTIONALLY(e, t, r = "EMPTY", i = n.CREATE()) {
		let { heading: a } = t.state;
		if (a) {
			let n = l.getDirectionalMove(a, !0);
			if (r === "ANY" || e.is(n, r)) {
				let r = e.move(n, i);
				return r && t.wr("location", n), r;
			}
		}
		return !1;
	}
	static SWAP_IN_DIRECTION(e, t, n, r = "EMPTY") {
		let { heading: i } = t.state;
		typeof n == "string" && (n = [n]);
		let a = n.map((e) => l.getDirectionalMove(e, !0));
		for (let n of a) if (r === "ANY" || e.is(n, r)) {
			let r = e.swap(n);
			return r && t.wr("location", n), r;
		}
	}
	static SWAP_DIRECTIONALLY(e, t, n = "EMPTY") {
		let { heading: r } = t.state;
		if (r) {
			let i = l.getDirectionalMove(r, !0);
			if (n === "ANY" || e.is(i, n)) {
				let n = e.swap(i);
				return n && t.wr("location", i), n;
			}
		}
		return !1;
	}
	static DIRECT(e, t, n) {
		let { atom: r } = e.getSite(t);
		return r && r.state.heading ? (r.state.heading = n, !0) : !1;
	}
}, d = class e {
	static GRID = e.MAKE_REPEATER(r.DIAGONAL4WAY);
	static SMALL_GRID = e.MAKE_REPEATER(r.DIAGONAL4WAY, 4);
	static H_LINE = e.MAKE_REPEATER([1, 4]);
	static V_LINE = e.MAKE_REPEATER([2, 3]);
	static MAKE_REPEATER(e, t) {
		return (n, r, i) => {
			let a = n.filterByType(e, "EMPTY");
			if (t) {
				let e = n.origin.atom.rd("buildStep") ?? 1;
				n.origin.atom.wr("buildStep", e), e < t && n.mutateMany(a, r, [{}, { buildStep: e + 1 }]);
			} else n.mutateMany(a, r);
			return n.mutate(0, i), !0;
		};
	}
}, f = class {
	static MAKE_DECAY(e, t = 1) {
		return (n, i) => {
			let { age: a } = i.state;
			a > e && r.oneIn(t) && n.destroy();
		};
	}
	static DECAY(e, t, n, i = 1) {
		let { age: a } = t.state;
		return a > n && r.oneIn(i) ? (e.destroy(), !0) : !1;
	}
}, p = class {
	static NAME = "REPEL";
	static CREATE(e, t, n = "EMPTY", r) {
		return (i) => {
			let a = !1;
			if (i.any(t, e)) {
				let e = i.filterByType(r, n);
				e.length && (a = i.swap(i.random(e)));
			}
			return a;
		};
	}
	static FAR_NORTH(e, t, n = "EMPTY") {
		return r.oneIn(5) && e.is(3, t) && e.is(10, n) && e.swap(10), !0;
	}
	static MAKE_REPELLER(e, t = [
		1,
		2,
		3,
		4,
		5,
		6,
		7,
		8
	], n = [
		37,
		38,
		39,
		40,
		25,
		26,
		27,
		28
	]) {
		return (i, a) => {
			let o = a.state.repelTypes ?? e;
			if (t.length > n.length) throw Error("fromSet must be less than or equal to length of toSet");
			let s = i.filter(t, o), c = i.filter(n, "EMPTY");
			if (s.length && c.length) {
				let e = Object.fromEntries(t.map((e, t) => [e, n[t]])), a = !1;
				return s.forEach((t) => {
					if (!a) {
						let n = e[t];
						if (c.includes(n)) a = i.move(n, void 0, t);
						else {
							let e = r.RANDOM(c);
							a = i.move(e, void 0, t);
						}
					}
				}), a;
			}
			return !1;
		};
	}
	static MAKE_AVOIDER(e, t = [
		1,
		2,
		3,
		4,
		5,
		6,
		7,
		8
	], n = [
		40,
		39,
		38,
		37,
		28,
		27,
		26,
		25
	]) {
		return (i, a) => {
			let o = a.state.repelTypes ?? e;
			if (t.length > n.length) throw Error("fromSet must be less than or equal to length of toSet");
			let s = i.filter(t, o), c = i.filter(n, "EMPTY");
			if (s.length && c.length) {
				Object.fromEntries(t.map((e, t) => [e, n[t]]));
				let e = !1;
				return s.forEach((t) => {
					e ||= i.move(r.RANDOM(c));
				}), e;
			}
			return !1;
		};
	}
	static MAKE_ATTRACTOR(e, t = r.ALLADJACENT) {
		return (n, i) => {
			let a = i.state.attractTypes ?? e, o = i.state.swapTypes ?? ["EMPTY"], s = n.filter(t, a);
			if (s.length) {
				let e = r.RANDOM(s), t = l.getInFront(l.indexToDirection(e), !0), i = n.filter(t, o);
				if (i.length) return i.sort((t, n) => Math.abs(e - t) - Math.abs(e - n)).slice(~~(i.length / 2)), n.swap(r.RANDOM(i));
			}
			return !1;
		};
	}
}, m = class e {
	static DOWN = e.CREATE(r.S);
	static SIDE = e.CREATE([6, 8]);
	static SLIP = e.CREATE(r.EQUATOR);
	static SINK = e.CREATE([
		...r.S,
		6,
		8
	], "WATER");
	static FLOAT = e.CREATE([
		...r.N,
		5,
		7
	], "WATER");
	static PATROL = e.CREATE(r.ADJACENT4WAY);
	static PATROL_8 = e.CREATE(r.ADJACENT8WAY);
	static CREATE(e, t = "EMPTY") {
		return (n, i = 1) => {
			if (r.oneIn(i) && n.any(e, t)) {
				let r = n.filter(e, t, !0)?.[0];
				return n.swap(r);
			}
			return !1;
		};
	}
}, h = class e extends t {
	static CREATE = e.CREATOR({
		name: "RES",
		class: e,
		color: 938240,
		groups: ["MFM"]
	});
	constructor(e, t = {}) {
		super(e, t);
	}
	behave(e) {
		super.behave(e), m.PATROL(e);
	}
}, g = class e extends t {
	static CREATE = e.CREATOR({
		name: "DREG",
		class: e,
		color: 0xff2020,
		groups: ["MFM"]
	}, {
		pDREG_CREATE: 1e3,
		pRES_CREATE: 200,
		pDREG_DESTROY: 10,
		pANY_DESTROY: 100
	});
	constructor(e, t = {}) {
		super(e, t);
	}
	behave(t) {
		super.behave(t);
		let n = t.filter(r.ADJACENT4WAY, null, !0)[0];
		if (t.is(n, "EMPTY")) {
			let i = r.oneIn(this.state.pDREG_CREATE), a = r.oneIn(this.state.pRES_CREATE);
			i ? t.move(n, e.CREATE()) : a ? t.move(n, h.CREATE()) : t.swap(n);
		} else (t.is(n, "DREG") && r.oneIn(this.state.pDREG_DESTROY) || r.oneIn(this.state.pANY_DESTROY)) && t.move(n);
	}
}, _ = class e extends t {
	static CREATE = e.CREATOR({
		name: "FORKBOMB",
		symbol: "FKB",
		class: e,
		color: 0xdd0000,
		groups: ["MFM"]
	});
	constructor(e, t = {}) {
		super(e, t);
	}
	behave(t) {
		super.behave(t), t.replace(r.RANDOM(r.ADJACENT4WAY), e.CREATE({ color: (this.rd("color") + 512) % 0xffffff }));
	}
}, v = class e extends t {
	static CREATE = e.CREATOR({
		name: "ANTIFORKBOMB",
		symbol: "AFK",
		class: e,
		color: 43741,
		groups: ["MFM"]
	});
	constructor(e, t = {}) {
		super(e, t);
	}
	behave(t) {
		super.behave(t);
		let n = t.filterByType(r.ADJACENT8WAY, "FORKBOMB");
		n.length && t.mutateMany(n, e.CREATE, [{ color: (this.rd("color") + 2048) % 0xffffff }, {}]), f.DECAY(t, this, 40);
		let i = t.filterByType(r.ADJACENT8WAY, "ANTIFORKBOMB");
		i.length && r.oneIn(2) && t.mutateMany(i, e.CREATE, [{ color: (this.rd("color") + 1024) % 0xaaffff }, { age: this.state.age - 1 }]);
	}
}, y = class e extends t {
	static CREATE = e.CREATOR({
		name: "SWAPLINE",
		symbol: "SWL",
		class: e,
		color: 0x99aa22,
		groups: ["Swaplines"]
	});
	static NORTH = e.CREATOR({
		name: "SWAPLINE NORTH",
		symbol: "SWL",
		class: e,
		color: 0x99aa22,
		classifications: ["SWAPLINE"],
		groups: ["Swaplines"]
	}, { heading: "N" });
	static SOUTH = e.CREATOR({
		name: "SWAPLINE SOUTH",
		symbol: "SWL",
		class: e,
		color: 0x99aa22,
		classifications: ["SWAPLINE"],
		groups: ["Swaplines"]
	}, { heading: "S" });
	static EAST = e.CREATOR({
		name: "SWAPLINE EAST",
		symbol: "SWL",
		class: e,
		color: 0x99aa22,
		classifications: ["SWAPLINE"],
		groups: ["Swaplines"]
	}, { heading: "E" });
	static WEST = e.CREATOR({
		name: "SWAPLINE WEST",
		symbol: "SWL",
		class: e,
		color: 0x99aa22,
		classifications: ["SWAPLINE"],
		groups: ["Swaplines"]
	}, { heading: "W" });
	static NW = e.CREATOR({
		name: "SWAPLINE NW",
		symbol: "SWL",
		class: e,
		color: 0x99aa22,
		classifications: ["SWAPLINE"],
		groups: ["Swaplines"]
	}, { heading: "NW" });
	static NE = e.CREATOR({
		name: "SWAPLINE NE",
		symbol: "SWL",
		class: e,
		color: 0x99aa22,
		classifications: ["SWAPLINE"],
		groups: ["Swaplines"]
	}, { heading: "NE" });
	static SW = e.CREATOR({
		name: "SWAPLINE SW",
		symbol: "SWL",
		class: e,
		color: 0x99aa22,
		classifications: ["SWAPLINE"],
		groups: ["Swaplines"]
	}, { heading: "SW" });
	static SE = e.CREATOR({
		name: "SWAPLINE SE",
		symbol: "SWL",
		class: e,
		color: 0x99aa22,
		classifications: ["SWAPLINE"],
		groups: ["Swaplines"]
	}, { heading: "SE" });
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.heading || (this.state.heading = "E"), this.state.phase = "BUILD";
	}
	behave(e) {
		super.behave(e);
		let t = l.directionToIndex(l.turnLeft(this.state.heading)), n = l.directionToIndex(l.turnRight(this.state.heading)), r = l.getInFront(this.state.heading);
		switch (e.is(r[0], "SWAPLINE") && e.destroy(), this.state.phase) {
			case "BUILD":
				let i = l.getInFront(l.veerLeft(this.state.heading)), a = l.getInFront(l.veerRight(this.state.heading));
				if (e.any([...i, ...a], "SWAPLINE")) return;
				if (e.is(t, "EMPTY") ? e.mutate(t, this.TYPE.CREATE) : this.state.color = 0xcccc00, e.is(n, "EMPTY") && (e.mutate(n, this.TYPE.CREATE), this.state.color = 0xffff00), !e.any([t, n], "EMPTY")) {
					this.state.phase = "WAIT_TO_SWAP";
					return;
				}
				e.destroy();
				break;
			case "WAIT_TO_SWAP":
				this.state.color = 6710886, e.getSite(t)?.atom.state.phase !== "BUILD" && e.getSite(n)?.atom.state.phase !== "BUILD" && (this.state.phase = "SWAP");
				break;
			case "SWAP":
				this.state.color = 0xff6600;
				let o = l.getInFront(l.turnLeft(l.veerLeft(this.state.heading))).slice(0, 2), s = l.getInFront(l.turnRight(l.veerRight(this.state.heading))).slice(0, 2);
				e.any([
					...r,
					...o,
					...s
				], "SWAPLINE") || u.SWAP_DIRECTIONALLY(e, this, "ANY"), e.getSite(r[0]) || (this.state.phase = "DIE");
				break;
			case "DIE": e.destroy();
		}
	}
}, b = class extends t {
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.classifyAs("BUILDER"), this.state.transitionAge || (this.state.transitionAge = 10);
	}
	behave(e) {
		super.behave(e);
		let { buildPath: t, atomizer: n, totalSteps: r, transitionAge: i, age: a } = this.state, o = this.state.currentStep ?? 0, s = this.state.didSpread ?? !1, c = e.filterByType(t, "EMPTY");
		!s && c.length && (r ? o < r && (e.mutateMany(c, this.TYPE.CREATE, [{}, { currentStep: o + 1 }]), this.state.totalSteps--) : e.mutateMany(c, this.TYPE.CREATE)), this.state.didSpread = !0, a > i && e.mutate(0, n);
	}
}, x = class e extends t {
	static CREATE = e.CREATOR({
		name: "WALL",
		class: e,
		color: 3346892,
		groups: ["Structural", "MFM"]
	});
	static MOVABLE_WALL = e.CREATOR({
		name: "MOVABLE WALL",
		class: e,
		color: 8917452,
		classifications: ["MOVABLE"],
		groups: ["Structural", "MFM"]
	});
	static DECAY_WALL = e.CREATOR({
		name: "DECAY WALL",
		class: e,
		color: 238,
		classifications: ["DECAYABLE", "WALL"],
		groups: ["Structural"]
	});
	static DECAY_WALL_10 = e.CREATOR({
		name: "DECAY WALL 10",
		class: e,
		color: 238,
		classifications: [
			"DECAYABLE",
			"WALL",
			"DECAY WALL"
		],
		groups: ["Structural"]
	}, { lifeSpan: 10 });
	static DECAY_WALL_25 = e.CREATOR({
		name: "DECAY WALL 25",
		class: e,
		color: 238,
		classifications: [
			"DECAYABLE",
			"WALL",
			"DECAY WALL"
		],
		groups: ["Structural"]
	}, { lifeSpan: 25 });
	static DECAY_WALL_50 = e.CREATOR({
		name: "DECAY WALL 50",
		class: e,
		color: 238,
		classifications: [
			"DECAYABLE",
			"WALL",
			"DECAY WALL"
		],
		groups: ["Structural"]
	}, { lifeSpan: 50 });
	static MOVABLE_WALL_GRID = b.CREATOR({
		name: "MOVABLE WALL GRID",
		class: b,
		color: 1184018,
		groups: ["Structural"]
	}, {
		buildPath: r.DIAGONAL4WAY,
		atomizer: e.MOVABLE_WALL
	});
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(e) {
		super.behave(e), e.selfIs("DECAYABLE") && f.DECAY(e, this, this.state.lifeSpan ?? 100, 2);
	}
}, S = class e extends t {
	static CREATE = e.CREATOR({
		name: "LIVING WALL",
		class: e,
		color: 2250154,
		groups: ["Structural", "MFM"]
	});
	static MOVABLE_LIVING_WALL = e.CREATOR({
		name: "MOVABLE LIVING WALL",
		class: e,
		color: 2250154,
		classifications: ["MOVABLE", "LIVING WALL"],
		groups: ["Structural", "MFM"]
	});
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(e) {
		super.behave(e), this.regen(e), this.populateRegenMap(e);
	}
	populateRegenMap(e) {
		let t = e.filterByType(r.ALLADJACENT, "LIVING WALL");
		t.length > (this.state.regenMap?.length ?? 0) && (this.state.regenMap = t.map((t) => [t, e.getSite(t).atom.TYPE.CREATE]), this.state.color = this.TYPE.color - this.state.regenMap.length * 6);
	}
	regen(e) {
		this.state.regenMap?.length && this.state.regenMap.forEach((t) => {
			e.is(t[0], "EMPTY") && e.mutate(t[0], t[1]);
		});
	}
}, C = class e extends t {
	static CREATE = e.CREATOR({
		name: "SAND",
		symbol: "SND",
		class: e,
		color: 0xffdd00,
		classifications: ["SAND", "MOVABLE"],
		groups: ["Environment"]
	});
	static RED_SAND = e.CREATOR({
		name: "RED SAND",
		class: e,
		color: 0xff0000,
		classifications: [
			"SAND",
			"BUBBLY",
			"MOVABLE"
		],
		groups: ["Environment"]
	});
	static PINK_SAND = e.CREATOR({
		name: "PINK SAND",
		class: e,
		color: 0xfa86c4,
		classifications: [
			"BUBBLY",
			"SAND",
			"FLOATS",
			"MOVABLE"
		],
		groups: ["Environment"]
	});
	static FLOATY_SAND = e.CREATOR({
		name: "FLOATY SAND",
		class: e,
		color: 0,
		classifications: [
			"FLOATS",
			"SAND",
			"MOVABLE"
		],
		groups: ["Environment"]
	});
	static GREEN_SAND = e.CREATOR({
		name: "GREEN SAND",
		class: e,
		color: 9095462,
		classifications: ["SAND", "MOVABLE"],
		groups: ["Environment"]
	});
	static BLUE_SAND = e.CREATOR({
		name: "BLUE SAND",
		class: e,
		color: 1671876,
		classifications: ["SAND", "MOVABLE"],
		groups: ["Environment"]
	});
	static PURPLE_SAND = e.CREATOR({
		name: "PURPLE SAND",
		class: e,
		color: 6966419,
		classifications: ["SAND", "MOVABLE"],
		groups: ["Environment"]
	});
	static SAND_GRID = b.CREATOR({
		name: "SAND GRID",
		class: b,
		color: 1184018,
		groups: ["Environment"]
	}, {
		buildPath: r.DIAGONAL4WAY,
		atomizer: e.CREATE,
		totalSteps: 40
	});
	static BUBBLE = p.CREATE("SAND", r.S_QUADRANT, "EMPTY", r.N_QUADRANT);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(t) {
		super.behave(t), m.DOWN(t) || m.SIDE(t), t.selfIs("BUBBLY") && e.BUBBLE(t), t.selfIs("FLOATS") ? m.FLOAT(t, 1.25) : m.SINK(t);
	}
}, w = class e extends t {
	static CREATE = e.CREATOR({
		name: "WATER",
		symbol: "SND",
		class: e,
		color: 4590,
		groups: ["Environment"]
	});
	static BUBBLY_WATER = e.CREATOR({
		name: "BUBBLY WATER",
		class: e,
		color: 4590,
		classifications: ["WATER", "BUBBLY"],
		groups: ["Environment"]
	});
	static WATER_GRID = b.CREATOR({
		name: "WATER GRID",
		class: b,
		color: 1184018,
		groups: ["Environment"]
	}, {
		buildPath: r.DIAGONAL4WAY,
		atomizer: e.CREATE,
		totalSteps: 40
	});
	static WATER_LINE = b.CREATOR({
		name: "WATER LINE",
		class: b,
		color: 1184018,
		groups: ["Environment"]
	}, {
		buildPath: [1, 4],
		atomizer: e.CREATE
	});
	static DO_BUBBLE = p.CREATE("WATER", r.S_QUADRANT, "EMPTY", r.N_QUADRANT);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.classifyAs("WATER");
	}
	behave(t) {
		super.behave(t), m.DOWN(t) || m.SLIP(t), t.selfIs("BUBBLY") && e.DO_BUBBLE(t);
	}
}, T = class e extends t {
	static CREATE = e.CREATOR({
		name: "GOOP",
		symbol: "GOP",
		class: e,
		color: 5542562,
		groups: ["Goopy Stuff"]
	});
	static WALL_GOOP = e.CREATOR({
		name: "WALL GOOP",
		class: e,
		color: 0xe692ff,
		classifications: ["GOOP"],
		groups: ["Goopy Stuff"]
	}, { stickyType: ["WALL"] });
	static LIFE_GOOP = e.CREATOR({
		name: "LIFE GOOP",
		class: e,
		color: 5548439,
		classifications: ["GOOP", "MOVABLE"],
		groups: ["Goopy Stuff"]
	}, { stickyType: ["DIRECTIONAL", "TAIL"] });
	static HC3_GOOP = e.CREATOR({
		name: "HC3 GOOP",
		class: e,
		color: 5548439,
		classifications: ["GOOP", "MOVABLE"],
		groups: ["Goopy Stuff"]
	}, { stickyType: ["HC3-END"] });
	static GOOP_GRID = b.CREATOR({
		name: "GOOP GRID",
		class: b,
		color: 1184018,
		groups: ["Goopy Stuff"]
	}, {
		buildPath: r.DIAGONAL4WAY,
		atomizer: e.LIFE_GOOP,
		totalSteps: 40
	});
	static ATTRACT = p.MAKE_ATTRACTOR(["GOOP"], [
		...r.LAYER2,
		...r.LAYER3,
		...r.LAYER4
	]);
	static AVOID = p.MAKE_AVOIDER(["GOOP"], [...r.LAYER1], [
		...r.LAYER2,
		...r.LAYER3,
		...r.LAYER4
	]);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.stickyType || (this.state.stickyType = ["GOOP"]), this.state.attractor = p.MAKE_ATTRACTOR(this.state.stickyType, [
			9,
			10,
			11,
			12,
			13,
			14,
			15,
			16,
			17,
			18,
			19,
			20,
			21,
			22,
			23,
			24,
			25,
			26,
			27,
			28,
			29,
			30,
			31,
			32,
			33,
			34,
			35,
			36,
			37,
			38,
			39,
			40
		]), this.state.avoider = p.MAKE_AVOIDER(this.state.stickyType, [
			1,
			2,
			3,
			4,
			5,
			6,
			7,
			8
		], [
			9,
			10,
			11,
			12,
			13,
			14,
			15,
			16,
			17,
			18,
			19,
			20,
			21,
			22,
			23,
			24
		]), this.state.aloneCount = 0;
	}
	behave(t) {
		super.behave(t), t.filterByType(r.ALLADJACENT, [...this.state.stickyType, "GOOP"]).length, !this.state.attractor(t, this) && !this.state.avoider(t, this) && e.ATTRACT(t, this);
	}
}, E = class e extends t {
	static N = e.CREATOR({
		name: "DIRECTOR N",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "N",
		directableTypes: ["DIRECTABLE"]
	});
	static S = e.CREATOR({
		name: "DIRECTOR S",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "S",
		directableTypes: ["DIRECTABLE"]
	});
	static E = e.CREATOR({
		name: "DIRECTOR E",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "E",
		directableTypes: ["DIRECTABLE"]
	});
	static W = e.CREATOR({
		name: "DIRECTOR W",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "W",
		directableTypes: ["DIRECTABLE"]
	});
	static NE = e.CREATOR({
		name: "DIRECTOR NE",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "NE",
		directableTypes: ["DIRECTABLE"]
	});
	static NW = e.CREATOR({
		name: "DIRECTOR NW",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "NW",
		directableTypes: ["DIRECTABLE"]
	});
	static SW = e.CREATOR({
		name: "DIRECTOR SW",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "SW",
		directableTypes: ["DIRECTABLE"]
	});
	static SE = e.CREATOR({
		name: "DIRECTOR SE",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "SE",
		directableTypes: ["DIRECTABLE"]
	});
	static NNE = e.CREATOR({
		name: "DIRECTOR NNE",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "NNE",
		directableTypes: ["DIRECTABLE"]
	});
	static NNW = e.CREATOR({
		name: "DIRECTOR NNW",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "NNW",
		directableTypes: ["DIRECTABLE"]
	});
	static ENE = e.CREATOR({
		name: "DIRECTOR ENE",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "ENE",
		directableTypes: ["DIRECTABLE"]
	});
	static WNW = e.CREATOR({
		name: "DIRECTOR WNW",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "WNW",
		directableTypes: ["DIRECTABLE"]
	});
	static SSE = e.CREATOR({
		name: "DIRECTOR SSE",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "SSE",
		directableTypes: ["DIRECTABLE"]
	});
	static SSW = e.CREATOR({
		name: "DIRECTOR SSW",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "SSW",
		directableTypes: ["DIRECTABLE"]
	});
	static ESE = e.CREATOR({
		name: "DIRECTOR ESE",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "ESE",
		directableTypes: ["DIRECTABLE"]
	});
	static WSW = e.CREATOR({
		name: "DIRECTOR WSW",
		symbol: "DTR",
		class: e,
		color: 6750777,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		pointing: "WSW",
		directableTypes: ["DIRECTABLE"]
	});
	static DIRECTORS_MAP = /* @__PURE__ */ new Map([
		["N", e.N],
		["E", e.E],
		["S", e.S],
		["W", e.W],
		["NE", e.NE],
		["NW", e.NW],
		["SE", e.SE],
		["SW", e.SW],
		["NNE", e.NNE],
		["NNW", e.NNW],
		["ENE", e.ENE],
		["WNW", e.WNW],
		["SSE", e.SSE],
		["SSW", e.SSW],
		["ESE", e.ESE],
		["WSW", e.WSW]
	]);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(e) {
		super.behave(e), this.state.directableTypes && this.state.directableTypes.forEach((t) => {
			e.filter(r.ALLADJACENT, t).forEach((t) => {
				u.DIRECT(e, t, this.state.pointing);
			});
		}), e.selfIs("DECAYABLE") && f.DECAY(e, this, this.state.lifeSpan ?? 100, 2);
	}
}, D = class e extends t {
	static CREATE = e.CREATOR({
		name: "LOOPER",
		symbol: "LPR",
		class: e,
		color: 0xff146f,
		groups: ["Life"]
	});
	static WONKY = e.CREATOR({
		name: "WONKY LOOPER",
		symbol: "LPR",
		class: e,
		color: 0xff146f,
		classifications: ["WONKY", "LOOPER"],
		groups: ["Life"]
	});
	static LOOP_WALL = x.CREATOR({
		name: "LOOP WALL",
		class: x,
		color: 6689177,
		classifications: ["DECAYABLE", "MOVABLE"]
	}, { lifeSpan: 150 });
	static LOOP_DIRECTOR = (e) => E.DIRECTORS_MAP.get(l.turnRight(e))({ classifications: ["LOOP DIRECTOR", "DECAYABLE"] }, { lifeSpan: 100 });
	static REPEL_DIRECTIONAL = p.MAKE_REPELLER(["DIRECTIONAL"], [
		1,
		2,
		3,
		4,
		5,
		6,
		7,
		8
	], [
		9,
		10,
		11,
		12,
		25,
		26,
		27,
		28
	]);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.classifyAs("DIRECTIONAL");
	}
	makeBigTail(t) {
		[
			...l.getLeft(this.state.heading, !0),
			l.getDirectionalMove(l.veerLeft(this.state.heading), !0),
			l.getDirectionalMove(l.veerRight(this.state.heading), !0),
			l.getDirectionalMove(l.turnRight(this.state.heading), !0),
			l.getDirectionalMove(l.turnLeft(this.state.heading), !0)
		].forEach((n) => {
			t.is(n, "EMPTY") && t.replace(n, e.LOOP_WALL());
		});
	}
	behave(t) {
		super.behave(t), e.REPEL_DIRECTIONAL(t, this), t.selfIs("WONKY") ? this.behaveAsWonky(t) : this.behaveAsLooper(t);
	}
	behaveAsLooper(t) {
		if (!this.state.heading) u.SET_DIRECTION(this, l.RANDOM(l.DIRECTIONS_PRIMARY)), this.state.moves = 0;
		else {
			let n = this.state.moves % 2 != 0, r;
			this.makeBigTail(t), n && (r = e.LOOP_DIRECTOR(this.state.heading)), u.MOVE_DIRECTIONALLY(t, this, [
				"LOOP WALL",
				"LOOP DIRECTOR",
				"EMPTY"
			], r), this.state.moves++, this.state.moves % 8 == 0 && u.VEER_RIGHT(this);
		}
	}
	behaveAsWonky(e) {
		this.state.heading ? (u.MOVE_DIRECTIONALLY(e, this, ["DECAY WALL", "EMPTY"], E.DIRECTORS_MAP.get(l.turnRight(this.state.heading))({ classifications: ["DECAY WALL", "DECAYABLE"] }, { lifeSpan: 50 })), this.state.age % 5 == 0 && u.SLIGHT_RIGHT(this)) : (u.SET_DIRECTION(this, l.RANDOM(l.DIRECTIONS)), this.state.moves = 0);
	}
}, O = class e extends t {
	static CREATE = e.CREATOR({
		name: "BEIN",
		symbol: "BNG",
		class: e,
		color: 0xbe146f,
		groups: ["MFM"]
	});
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(e) {
		super.behave(e);
	}
}, k = class e extends t {
	static CREATE = e.CREATOR({
		name: "SIGNAL",
		class: e,
		color: 4596060,
		classifications: [
			"DIRECTIONAL",
			"DECAYABLE",
			"MOVABLE"
		],
		groups: ["MFM"]
	});
	static N = e.CREATOR({
		name: "SIGNAL",
		class: e,
		color: 0xa414ff,
		classifications: ["DIRECTIONAL", "DECAYABLE"],
		groups: []
	}, { heading: "N" });
	static NE = e.CREATOR({
		name: "SIGNAL",
		class: e,
		color: 0xa414ff,
		classifications: ["DIRECTIONAL", "DECAYABLE"],
		groups: []
	}, { heading: "NE" });
	static E = e.CREATOR({
		name: "SIGNAL",
		class: e,
		color: 0xa414ff,
		classifications: ["DIRECTIONAL", "DECAYABLE"],
		groups: []
	}, { heading: "E" });
	static SE = e.CREATOR({
		name: "SIGNAL",
		class: e,
		color: 0xa414ff,
		classifications: ["DIRECTIONAL", "DECAYABLE"],
		groups: []
	}, { heading: "SE" });
	static S = e.CREATOR({
		name: "SIGNAL",
		class: e,
		color: 0xa414ff,
		classifications: ["DIRECTIONAL", "DECAYABLE"],
		groups: []
	}, { heading: "S" });
	static SW = e.CREATOR({
		name: "SIGNAL",
		class: e,
		color: 0xa414ff,
		classifications: ["DIRECTIONAL", "DECAYABLE"],
		groups: []
	}, { heading: "SW" });
	static W = e.CREATOR({
		name: "SIGNAL",
		class: e,
		color: 0xa414ff,
		classifications: ["DIRECTIONAL", "DECAYABLE"],
		groups: []
	}, { heading: "W" });
	static NW = e.CREATOR({
		name: "SIGNAL",
		class: e,
		color: 0xa414ff,
		classifications: ["DIRECTIONAL", "DECAYABLE"],
		groups: []
	}, { heading: "NW" });
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(e) {
		super.behave(e), e.selfIs("DECAYABLE") && f.DECAY(e, this, this.state.lifeSpan ?? 50, 2), this.state.heading || u.SET_DIRECTION(this, l.RANDOM()), u.MOVE_DIRECTIONALLY(e, this);
	}
}, A = class {
	static SENSE(e, t, n = r.ALLADJACENT, i = 1, a = 1) {
		let o = e.howMany(n, t);
		return !(o < i || o > a);
	}
	static SIGNAL(e, t, n) {
		let i = r.RANDOM(r.LAYER3);
		e.is(i, "EMPTY") && e.mutate(i, k.CREATE, [{}, {
			heading: l.indexToDirection(i),
			signalType: t,
			message: n
		}]);
	}
	static RECEIVE_SIGNAL(e, t, n = r.ALLADJACENT) {
		let i = e.filter(n, "SIGNAL", !0)?.[0];
		if (!i) return null;
		let a = e.getSite(i)?.atom, o = a.state.message;
		if (o.senderId === t.state.uid) return null;
		let s = l.reverse(a.state.heading);
		return e.destroy(i), {
			...o,
			signalDirection: s
		};
	}
}, j = class e extends t {
	static CREATE = e.CREATOR({
		name: "WANDERER",
		class: e,
		color: 0xbe146f,
		classifications: ["DIRECTIONAL", "DIRECTABLE"],
		groups: ["Life"]
	});
	static FLY = e.CREATOR({
		name: "FLY",
		class: e,
		color: 0xccaaff,
		classifications: ["DIRECTIONAL", "DIRECTABLE"],
		groups: ["Life"]
	});
	static MOSQUITO = e.CREATOR({
		name: "MOSQUITO",
		class: e,
		color: 0xccff55,
		classifications: ["DIRECTIONAL", "DIRECTABLE"],
		groups: ["Life"]
	});
	static BIRD = e.CREATOR({
		name: "BIRD",
		class: e,
		color: 4889583,
		classifications: ["DIRECTIONAL", "DIRECTABLE"],
		groups: ["Life"]
	});
	static FLOCKER = e.CREATOR({
		name: "FLOCKER",
		class: e,
		color: 4889583,
		classifications: [
			"DIRECTIONAL",
			"DIRECTABLE",
			"MOVABLE"
		],
		groups: ["Life"]
	});
	static SWAMPDATA = e.CREATOR({
		name: "SWAMP DATA",
		class: e,
		color: 5513984,
		classifications: [
			"OFSWAMP",
			"DIRECTIONAL",
			"DIRECTABLE"
		],
		groups: ["Swamp"]
	});
	static BIRD_WING = x.CREATOR({
		name: "BIRD WING",
		class: x,
		color: 3836895,
		classifications: [
			"DECAYABLE",
			"BIRD",
			"DIRECTABLE",
			"TAIL"
		]
	}, { lifeSpan: 2 });
	static FLY_TAIL = x.CREATOR({
		name: "FLY TAIL",
		class: x,
		color: 0x991144,
		classifications: ["DECAYABLE", "TAIL"]
	}, { lifeSpan: 10 });
	static MOSQUITO_TAIL = x.CREATOR({
		name: "MOSQUITO TAIL",
		class: x,
		color: 5601024,
		classifications: ["DECAYABLE", "TAIL"]
	}, { lifeSpan: 10 });
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.colorMap = {
			N: 0xf77189,
			NNE: 0xf77732,
			NE: 0xce9032,
			ENE: 0xb39b32,
			E: 9937969,
			ESE: 7122225,
			SE: 3322214,
			SSE: 3452814,
			S: 3583396,
			SSW: 3648440,
			SW: 3778512,
			WSW: 5938932,
			W: 0xa48cf4,
			WNW: 0xd673f4,
			NW: 0xf561dd,
			NNW: 0xf66ab5
		}, this.state.setColor = () => {
			this.state.color = this.state.colorMap[this.state.heading] ?? 5601024;
		}, this.state.senseCount = 0;
	}
	behave(e) {
		if (super.behave(e), this.state.heading) {
			let t = l.getInFront(this.state.heading)[0];
			e.is(t, "MOVABLE") && p.MAKE_REPELLER(["MOVABLE"], [t], e.shuffleSites([
				9,
				10,
				11,
				12,
				25,
				26,
				27,
				28,
				29,
				30,
				31,
				32,
				33,
				34,
				35,
				36
			]))(e, this);
		}
		if (e.selfIs("FLY")) this.behaveAsFly(e);
		else if (e.selfIs("MOSQUITO")) this.behaveAsMosquito(e);
		else if (e.selfIs("BIRD")) this.behaveAsBird(e);
		else if (e.selfIs("SWAMP DATA")) this.behaveAsSwampData(e);
		else if (e.selfIs("FLOCKER")) this.behaveAsFlocker(e);
		else {
			if (!this.state.heading) {
				u.SET_DIRECTION(this, l.RANDOM());
				return;
			}
			if (A.SENSE(e, "WALL", r.ADJACENT8WAY)) {
				this.state.senseCount++, this.state.senseCount > 1 && (A.SIGNAL(e, "BECKON", {
					senderId: this.state.uid,
					senderType: this.TYPE,
					signalType: "BECKON",
					message: "hey"
				}), this.state.senseCount = 0);
				return;
			}
			let t = A.RECEIVE_SIGNAL(e, this, r.ALLADJACENT);
			if (t && (console.log(t), this.state.heading = t.signalDirection), !e.exists(l.getInFront(this.state.heading)[0])) {
				u.REVERSE(this), u.SLIGHT_RANDOMLY(this);
				return;
			}
			u.MOVE_DIRECTIONALLY(e, this) || u.SLIGHT_RANDOMLY(this);
		}
	}
	behaveAsFly(t) {
		this.state.heading ? ([l.getDirectionalMove(l.turnRight(this.state.heading), !0), l.getDirectionalMove(l.turnLeft(this.state.heading), !0)].forEach((n) => {
			t.is(n, "EMPTY") && t.replace(n, e.FLY_TAIL());
		}), u.MOVE_DIRECTIONALLY(t, this, "EMPTY", e.FLY_TAIL()), r.oneIn(2) && u.SLIGHT_RANDOMLY(this)) : u.SET_DIRECTION(this, l.RANDOM());
	}
	behaveAsMosquito(t) {
		this.state.heading ? (u.MOVE_DIRECTIONALLY(t, this, "EMPTY", e.MOSQUITO_TAIL()), u.SLIGHT_RANDOMLY(this)) : u.SET_DIRECTION(this, l.RANDOM());
	}
	behaveAsBird(t) {
		if (!this.state.heading) u.SET_DIRECTION(this, l.RANDOM());
		else {
			let n = t.filter(r.ALLADJACENT, "BIRD", !0)[0];
			n && (this.state.heading = t.getSite(n).atom.state.heading ?? this.state.heading), [l.getDirectionalMove(l.turnRight(this.state.heading), !0), l.getDirectionalMove(l.turnLeft(this.state.heading), !0)].forEach((n) => {
				t.is(n, "EMPTY") && t.replace(n, e.BIRD_WING({}, { heading: this.state.heading }));
			}), u.MOVE_DIRECTIONALLY(t, this, "EMPTY") ? r.oneIn(4) && u.SLIGHT_RANDOMLY(this) : u.REVERSE(this);
		}
	}
	behaveAsFlocker(e) {
		if (console.log("flocker"), !this.state.heading) {
			u.SET_DIRECTION(this, l.RANDOM());
			return;
		}
		if (!e.exists(l.getInFront(this.state.heading)[0])) {
			u.REVERSE(this), u.SLIGHT_RANDOMLY(this);
			return;
		}
		let t = e.filter(l.getInFront(this.state.heading, !0), "FLCOKER", !0)?.[0];
		t ? this.state.heading = e.getSite(t).atom.state.heading : r.oneIn(100) && u.SLIGHT_RANDOMLY(this);
		let n = e.filter(l.getBehind(this.state.heading, !0), "FLOCKER", !1);
		n.length > 0 && n.forEach((t) => {
			e.getSite(t).atom.state.heading = this.state.heading;
		}), u.MOVE_DIRECTIONALLY(e, this) || u.SLIGHT_RANDOMLY(this), this.state.setColor();
	}
	behaveAsSwampData(e) {
		this.state.heading ? (e.filter(l.getInFront(this.state.heading), "EMPTY").length && u.REVERSE(this), r.oneIn(10) && (u.SWAP_DIRECTIONALLY(e, this, "SWAMP"), u.SLIGHT_RANDOMLY(this))) : u.SET_DIRECTION(this, l.RANDOM());
	}
	blazeTrail(e) {
		if (this.state.heading) {
			let t = l.getInFront(l.turnLeft(this.state.heading))[1], r = l.getInFront(l.turnRight(this.state.heading))[1];
			e.is(t, "EMPTY") ? e.mutate(t, x.MOVABLE_WALL) : e.is(t, "MOVABLE WALL") && e.mutate(t, n.CREATE), e.is(r, "EMPTY") ? e.mutate(r, x.MOVABLE_WALL) : e.is(r, "MOVABLE WALL") && e.mutate(r, n.CREATE);
		}
	}
}, M = class e extends t {
	static CREATE = e.CREATOR({
		name: "DIRECTOR WALL",
		symbol: "DRWL",
		class: e,
		color: 0xbe146f,
		groups: ["Structural"]
	});
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(e) {
		super.behave(e);
		let t = e.filterByType([
			...r.LAYER1,
			...r.LAYER2,
			...r.LAYER3
		], ["EMPTY", "DIRECTOR"]);
		t.length > 0 && e.mutateMany(t, x.CREATE);
		let n = e.filterByType(r.LAYER4, "EMPTY");
		if (n.length > 0 && n.forEach((t) => {
			let n = l.indexToDirection(t), r = l.turnLeft(n);
			e.mutate(t, E.DIRECTORS_MAP.get(r));
		}), r.oneIn(1e3)) {
			let t = e.filterByType(r.LAYER4, "DIRECTOR");
			e.destroy(e.random(t));
		}
	}
}, N = class e extends t {
	static CREATE = e.CREATOR({
		name: "DIRDIR",
		symbol: "DDIR",
		class: e,
		color: 0xaaaaaa,
		groups: ["Agents"],
		classifications: ["DIRECTOR"]
	});
	static DDIR_ONCE = e.CREATOR({
		name: "DIRDIR ONCE",
		symbol: "DDIRO",
		class: e,
		color: 0x999999,
		classifications: ["DIRECTOR"],
		groups: ["Agents"]
	}, {
		directableTypes: ["DIRECTABLE"],
		once: !0
	});
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(e) {
		if (super.behave(e), !this.state.heading) {
			this.state.heading = l.RANDOM(l.DIRECTIONS);
			return;
		}
		let t = e.filterByType(r.ALLADJACENT, this.state?.directableTypes ?? ["DIRECTABLE"]);
		if (t.length > 0) {
			let n = t[0], r = u.DIRECT(e, n, this.state?.pointing ?? l.reverse(this.state.heading));
			if (this.state.once && r) {
				e.destroy(0);
				return;
			}
		}
		this.state.heading && (u.MOVE_DIRECTIONALLY(e, this, this.state.direction) || (this.state.heading = l.slightRandom(this.state.heading)));
	}
}, P = class e extends t {
	static CREATE = e.CREATOR({
		name: "SWAMP WORKER",
		symbol: "SWK",
		class: e,
		color: 214543,
		classifications: [
			"OFSWAMP",
			"DIRECTIONAL",
			"SWAMPLING"
		],
		groups: ["Swamp"]
	});
	constructor(e, t = {}) {
		super(e, t);
	}
	behave(e) {
		super.behave(e);
		let t = e.filterByType(r.ADJACENT8WAY, "SWAMP WORKER");
		e.filterByType(r.ALLADJACENT, "OFSWAMP").length < r.ALLADJACENT.length * .4 || t.length ? e.mutate(0, F.CREATE) : this.state.heading ? u.SWAP_DIRECTIONALLY(e, this, "SWAMP") ? u.VEER_RIGHT(this) : u.SLIGHT_RIGHT(this) : u.SET_DIRECTION(this, l.RANDOM(l.DIRECTIONS_PRIMARY));
	}
}, F = class e extends t {
	static CREATE = e.CREATOR({
		name: "SWAMP",
		class: e,
		color: 4021041,
		classifications: [
			"ENV",
			"OFSWAMP",
			"DECAYABLE"
		],
		groups: ["Swamp"]
	});
	static BOG = x.CREATOR({
		name: "BOG",
		class: x,
		classifications: ["DECAYABLE"],
		color: 1320454
	}, { lifeSpan: 45 });
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.lifeSpan = this.state.lifeSpan ?? 90;
	}
	behave(t) {
		super.behave(t);
		let n = t.filterByType(r.ADJACENT8WAY, "SWAMPLING"), i = t.filterByType(r.ADJACENT8WAY, "OFSWAMP"), a = t.filterByType(r.ALLADJACENT, "SWAMP");
		!this.state.made && a.length === r.ALLADJACENT.length ? (this.state.made = !0, t.mutate(0, P.CREATE)) : n.length > 0 ? (this.state.age = 0, r.oneIn(6) && this.grow(t)) : t.selfIs("DECAYABLE") && i.length < 7 ? f.DECAY(t, this, this.state.lifeSpan) && t.mutate(0, e.BOG) : this.state.age = 0;
	}
	grow(e) {
		let t = e.filterByType(r.ADJACENT4WAY, "EMPTY");
		t.length && e.mutate(e.random(t), this.TYPE.CREATE);
	}
}, I = class e extends t {
	static CREATE = e.CREATOR({
		name: "SWAMPLING",
		class: e,
		color: 2280584,
		classifications: [
			"OFSWAMP",
			"DIRECTIONAL",
			"DIRECTABLE"
		],
		groups: ["Swamp"]
	});
	constructor(e, t = {}) {
		super(e, t);
	}
	behave(e) {
		if (super.behave(e), this.state.heading) e.filterByType(r.ADJACENT8WAY, "EMPTY").length > 1 && u.SLIGHT_RIGHT(this), u.SWAP_DIRECTIONALLY(e, this, "SWAMP"), r.oneIn(1.5) && u.SLIGHT_RIGHT(this);
		else {
			u.SET_DIRECTION(this, l.RANDOM());
			let t = e.filterByType(r.ADJACENT8WAY, "EMPTY");
			t.length && e.mutateMany(t, F.CREATE);
		}
	}
}, L = class e extends t {
	static CREATE = e.CREATOR({
		name: "SENTRY",
		class: e,
		color: 0xa414ff,
		classifications: ["DIRECTIONAL", "DIRECTABLE"],
		groups: ["MFM"]
	});
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(e) {
		super.behave(e), this.state.heading ? (u.MOVE_DIRECTIONALLY(e, this), u.SLIGHT_RANDOMLY(this)) : u.SET_DIRECTION(this, l.RANDOM());
		let t = e.filter(r.ALLADJACENT, "FORKBOMB", !0);
		t.length && e.mutate(t[0], v.CREATE);
	}
}, R = class e extends t {
	static CREATE = e.CREATOR({
		name: "HARDCELL3x16",
		symbol: "HC3",
		class: e,
		color: 0xbe146f,
		classifications: ["HARDCELL3"],
		groups: ["MFM"]
	});
	static HC3x8 = e.CREATOR({
		name: "HARDCELL3x8",
		symbol: "HC3",
		class: e,
		color: 0xbe146f,
		classifications: ["HARDCELL3"],
		groups: ["MFM"]
	}, { maxHops: 8 });
	static HC3x4 = e.CREATOR({
		name: "HARDCELL3x4",
		symbol: "HC3",
		class: e,
		color: 0xbe146f,
		classifications: ["HARDCELL3"],
		groups: ["MFM"]
	}, { maxHops: 4 });
	static CELL_SITES = [
		21,
		22,
		23,
		24
	];
	static CELL_WANDER_MAP = /* @__PURE__ */ new Map([
		[0, [
			1,
			2,
			3,
			4
		]],
		[21, [
			9,
			29,
			30,
			37
		]],
		[22, [
			10,
			31,
			33,
			38
		]],
		[23, [
			11,
			32,
			34,
			39
		]],
		[24, [
			12,
			35,
			36,
			40
		]]
	]);
	static CELL_DIRECTION_MAP = /* @__PURE__ */ new Map([
		[2, "N"],
		[11, "N"],
		[29, "N"],
		[35, "N"],
		[38, "N"],
		[4, "E"],
		[9, "E"],
		[33, "E"],
		[34, "E"],
		[40, "E"],
		[1, "W"],
		[12, "W"],
		[31, "W"],
		[32, "W"],
		[37, "W"],
		[3, "S"],
		[10, "S"],
		[30, "S"],
		[36, "S"],
		[39, "S"]
	]);
	static COLORS = [
		0xff0000,
		0xff7f00,
		0xffff00,
		65280,
		255,
		4915330,
		606419
	];
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.maxHops = this.state.maxHops ?? 16, this.state.stasus = !1, this.state.localId || (this.state.localId = (~~(Math.random() * 255)).toString(16)), this.classifyAs(`HC3-${this.state.localId}`);
	}
	behave(t) {
		if (super.behave(t), this.state.stasus = this.hasStasis(t), this.state.hops === void 0 || this.hasBadStructure(t)) this.figureHops(t);
		else {
			if (!this.isRoot()) {
				let e = this.shouldMove(t);
				if (e) {
					u.MOVE_IN_DIRECTION(t, this, e);
					return;
				}
			}
			if (this.shouldRegrow(t)) {
				let n = t.filter(e.CELL_SITES, "EMPTY");
				n.length && t.mutateMany(n, e.CREATOR(this.TYPE, {
					maxHops: this.state.maxHops,
					localId: this.state.localId
				}));
			}
			this.isRoot() && this.state.stasus && r.oneIn(4) && this.canMove(t) && t.swap(r.RANDOM(e.CELL_WANDER_MAP.get(0)), 0), this.isEnd() && this.classifyAs("HC3-END");
		}
	}
	hasStasis(t) {
		return this.isEnd() ? !0 : this.neighbors(t).length === t.getSites(e.CELL_SITES).filter((e) => e).length && !this.upstreams(t).map((e) => t.getSite(e).atom.state.stasus ?? !1).some((e) => !e);
	}
	hasBadStructure(e) {
		let t = this.neighbors(e).map((t) => e.getSite(t).atom.state.hops);
		return t.some((e) => e === void 0) || t.some((e) => e > this.state.hops + 1) || t.some((e) => e < this.state.hops - 1) || t.some((e) => e === void 0);
	}
	figureHops(e) {
		let t = this.neighbors(e);
		if (t.length === 0 || this.state.hops === 0) this.state.hops = 0, this.setColor();
		else {
			{
				let n = t.map((t) => e.getSite(t)?.atom.state.hops).filter((e) => !isNaN(e) && e !== void 0);
				if (n.length) this.state.hops = Math.min(...n) + 1;
				else return;
			}
			this.setColor(), isNaN(this.state.hops) && e.destroy();
		}
	}
	setColor() {
		this.state.color = e.COLORS[this.state.hops % e.COLORS.length];
	}
	canMove(t) {
		return this.neighbors(t).length === e.CELL_SITES.length;
	}
	shouldRegrow(e) {
		return !(this.isEnd() || e.filter(r.ALLADJACENT, this.localType()).length === 4);
	}
	shouldMove(t) {
		let n = t.filter(e.CELL_SITES, "EMPTY");
		if (n.length) {
			let i = r.RANDOM(n), a = e.CELL_WANDER_MAP.get(i), o = t.filter(a, this.localType()).filter((e) => t.getSite(e).atom.state.hops < this.state.hops);
			if (o.length) {
				let t = r.RANDOM(o);
				return e.CELL_DIRECTION_MAP.get(t);
			}
		}
		return !1;
	}
	localType() {
		return `HC3-${this.state.localId}`;
	}
	isRoot() {
		return this.state.hops === 0;
	}
	isEnd() {
		return this.state.hops === this.state.maxHops;
	}
	upstreams(t) {
		return t.filter(e.CELL_SITES, this.localType()).filter((e) => t.getSite(e)?.atom.state?.hops > this.state.hops);
	}
	downstreams(t) {
		return t.filter(e.CELL_SITES, this.localType()).filter((e) => t.getSite(e)?.atom.state?.hops < this.state.hops);
	}
	neighbors(t) {
		return t.filter(e.CELL_SITES, this.localType());
	}
	getDirectionFromWanderMap(t, n) {
		let r = e.CELL_WANDER_MAP.get(n);
		if (!r) return;
		let i = t.filter(r, this.localType(), !0)?.[0];
		if (i) return e.CELL_DIRECTION_MAP.get(i);
	}
}, z = class e extends t {
	static CREATE = e.CREATOR({
		name: "SWAPWORM",
		symbol: "SWP",
		class: e,
		color: 0xbe146f,
		classifications: [
			"DIRECTIONAL",
			"DIRECTABLE",
			"WORM"
		],
		groups: ["Life"]
	});
	static SMOLSW = e.CREATOR({
		name: "SMOLSW",
		symbol: "SWP",
		class: e,
		color: 0xbe146f,
		classifications: [
			"SWAPWORM",
			"DIRECTIONAL",
			"DIRECTABLE",
			"WORM"
		],
		groups: ["Life"]
	}, { growCount: 2 });
	static BIGSW = e.CREATOR({
		name: "BIGSW",
		symbol: "SWP",
		class: e,
		color: 0xbe146f,
		classifications: [
			"SWAPWORM",
			"DIRECTIONAL",
			"DIRECTABLE",
			"WORM"
		],
		groups: ["Life"]
	}, { growCount: 24 });
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.growCount = this.state.growCount ?? 8;
	}
	behave(e) {
		super.behave(e);
		let t = this.establishType(e), n = !1;
		if (!t && this.state.age > 1 && e.destroy(), !(this.state.growCount && (n = this.grow(e), n))) switch (t) {
			case "HEAD": return this.move(e);
			case "MIDDLE":
				if (this.isAheadTemp(e) && (n = this.swapSegments(e, this.state.ahead), n)) return;
				break;
			case "TAIL": if (this.isTemp()) {
				let t = this.getSegment(e, this.state.ahead);
				t && (t.state.behind = null), e.destroy();
			} else if (this.isAheadTemp(e) && (n = this.swapSegments(e, this.state.ahead), n)) return;
		}
	}
	establishType(e) {
		this.confirmBehind(e), this.confirmAhead(e);
		let t;
		return this.isHead() ? (this.state.color = 0xddeeff, t = "HEAD") : this.isTail() ? t = "TAIL" : this.isMiddle() && (t = "MIDDLE"), this.isTemp(), t;
	}
	isHead() {
		return !(this.state.ahead || !this.state.behind);
	}
	isTail() {
		return !(!this.state.ahead || this.state.behind);
	}
	isMiddle() {
		return !!(this.state.ahead && this.state.behind);
	}
	isTemp() {
		return this.state.temp;
	}
	confirmBehind(e) {
		let t = this.getSegment(e, this.state.behind);
		return !t || t && !t.is("SWAPWORM") ? (this.state.behind = null, !1) : !0;
	}
	confirmAhead(e) {
		let t = this.getSegment(e, this.state.ahead);
		return !t || t && !t.is("SWAPWORM") ? (this.state.ahead = null, !1) : !0;
	}
	isBehindTemp(e) {
		if (this.state.behind) {
			let t = this.getSegment(e, this.state.behind);
			if (t && t.state.temp) return !0;
		}
		return !1;
	}
	isAheadTemp(e) {
		if (this.state.ahead) {
			let t = this.getSegment(e, this.state.ahead);
			if (t && t.state.temp) return !0;
		}
		return !1;
	}
	makeGrowSegment(t) {
		return e.CREATE(this.TYPE, {
			growCount: 0,
			ahead: t,
			behind: this.state.behind
		});
	}
	makeGrowTemp(t) {
		return e.CREATE(this.TYPE, {
			growCount: 0,
			ahead: t,
			behind: this.state.behind,
			temp: !0
		});
	}
	getSegment(e, t) {
		if (!t && t !== 0) return;
		let n = e.getSite(t)?.atom;
		if (n && n.is("SWAPWORM")) return n;
	}
	swapSegments(e, t) {
		let n = this.getSegment(e, t);
		return [this.state.ahead, this.state.behind, n.state.ahead, n.state.behind] = [
			n.state.ahead,
			n.state.behind,
			this.state.ahead,
			this.state.behind
		], e.swap(t);
	}
	grow(e) {
		let t = Math.min(...e.filter(r.ADJACENT8WAY, "EMPTY"));
		if (t && t !== 1e400) {
			let n = e.move(t, this.makeGrowSegment(t));
			return n && (this.state.growCount--, this.state.behind = r.OPPOSITES[t]), n;
		}
		return !1;
	}
	move(e) {
		if (this.state?.status === "HELD") return !1;
		if (!this.state.heading) u.SET_DIRECTION(this, l.RANDOM());
		else if (r.oneIn(2)) {
			let t = l.getDirectionalMove(this.state.heading, !0), n = !1;
			return e.is(t, "EMPTY") && (n = e.move(t, this.makeGrowTemp(t))), this.state?.status !== "DIRECTED" && r.oneIn(10) && u.SLIGHT_RANDOMLY(this), n ? this.state.behind = r.OPPOSITES[t] : u.SLIGHT_RANDOMLY(this), n;
		}
		return !1;
	}
}, B = class e extends t {
	static CREATE = e.CREATOR({
		name: "WORMTRAP",
		class: e,
		color: 8930542,
		groups: ["Structural"]
	});
	static BUILDER = b.CREATOR({
		name: "WORM TRAP WALL",
		class: b,
		color: 1184018,
		groups: ["Misc"]
	}, {
		buildPath: [4],
		totalSteps: 5,
		atomizer: x.CREATE,
		transitionAge: 1
	});
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.status = "LOOKING";
	}
	behave(t) {
		switch (super.behave(t), this.state.status) {
			case "LOOKING":
				this.captureWorm(t);
				break;
			case "HOLDING":
				t.mutate(2, e.BUILDER), t.mutate(3, e.BUILDER), this.state.status = "BUILT";
				break;
			case "BUILT":
				if (t.is(1, "SWAPWORM")) {
					let e = t.getSite(1).atom;
					e.state.heading = "E", e.state.status = "DIRECTED";
				}
				if (t.is(2, "WORM TRAP WALL")) return;
				if (t.is(2, "WALL")) t.swap(4);
				else {
					t.mutateMany([2, 3], x.CREATE), this.state.status = "DONE";
					return;
				}
		}
		t.selfIs("DECAYABLE") && f.DECAY(t, this, this.state.lifeSpan ?? 100, 2);
	}
	captureWorm(e) {
		let t = e.filter([
			1,
			5,
			6,
			9
		], "SWAPWORM");
		if (t.length > 0) {
			let n = e.getSite(r.RANDOM(t)).atom, i = e.filter([
				,
				2,
				3,
				10,
				11,
				15,
				16,
				13,
				14,
				21,
				25,
				26,
				29,
				30,
				37
			], "EMPTY");
			return e.mutateMany(i, x.CREATE), n.state.status = "DIRECTED", this.state.status = "HOLDING", !0;
		}
		return !1;
	}
}, V = class e extends t {
	static CREATE = e.CREATOR({
		name: "MESHNET",
		symbol: "MNT",
		class: e,
		color: 0xee2211,
		groups: ["MFM"]
	});
	static ATTRACT = p.MAKE_ATTRACTOR(["MESHNET"], r.ALLADJACENT);
	static AVOID = p.MAKE_AVOIDER(["MESHNET"], [
		...r.LAYER1,
		...r.LAYER2,
		...r.LAYER3
	], [
		...r.LAYER4,
		...r.LAYER4,
		...r.LAYER4
	]);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.homeostasis = 5, this.state.inactivityCounter = 0;
	}
	behave(t) {
		super.behave(t), this.state.hasData || this.state.hadData ? this.state.inactivityCounter = 0 : this.state.inactivityCounter++;
		let n = t.filterByType([...r.LAYER1, ...r.ADJACENT8WAY], "MESHNET"), i = t.filterByType(r.ALLADJACENT, "MESHNET");
		if (i.length > 1) this.state.color = 65280;
		else {
			this.state.color = 0xee2211, e.ATTRACT(t, this) || t.swap(t.random(r.ALLADJACENT));
			return;
		}
		if (i.length === 0) {
			e.ATTRACT(t, this) || t.swap(t.random(r.ALLADJACENT));
			return;
		}
		if (n.length > 0) {
			e.AVOID(t, this);
			return;
		}
		let a = t.filterByType(r.ADJACENT8WAY, "RES");
		if (a.length > 0) t.destroy(a[0]), this.state.hasData = !0, this.state.hadData = !0;
		else if (this.state.hasData) {
			if (this.state.color = 0xffbb33, i.length > 0) {
				let e = t.getSite(r.RANDOM(i)).atom;
				e.state.hasData || (this.state.hasData = !1, this.state.hadData = !0, e.state.hasData = !0);
			}
		} else this.state.hadData && !this.state.hasData && (this.state.color = 0), this.state.inactivityCounter > 1e3 && (this.state.inactivityCounter = 0, t.swap(t.random(r.ALLADJACENT)));
	}
};
export { v as AntiForkBomb, O as Bein, d as Build, b as Builder, c as CapabilityRegistry, g as DReg, f as Decay, N as DirectionalDirector, E as Director, M as DirectorWall, t as Element, e as ElementRegistry, n as Empty, r as EventWindow, _ as ForkBomb, T as Goop, R as HardCell3, S as LivingWall, D as Looper, V as MeshNet, p as Repel, h as Res, C as Sand, L as Sentry, k as Signal, i as Site, F as Swamp, P as SwampWorker, I as Swampling, m as Swap, y as SwapLine, z as SwapWorm, o as Tile, s as VirtualEventWindow, x as Wall, j as Wanderer, w as Water, l as Wayfinder, u as Wayfinding, B as WormTrap };
