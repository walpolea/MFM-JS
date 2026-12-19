// src/mfm/ElementRegistry.ts
var e = class {
	static TYPES = /* @__PURE__ */ new Map();
	static GROUPS = /* @__PURE__ */ new Map();
	static registerType(e) {
		this.TYPES.set(e.name.toUpperCase(), e), (e.groups ?? ["Misc"]).forEach((t) => {
			this.GROUPS.has(t) || this.GROUPS.set(t, []), this.GROUPS.get(t).push(e);
		});
	}
	static getType(e) {
		return typeof e == "string" ? this.TYPES.get(e.toUpperCase()) : this.TYPES.get(e.name.toUpperCase());
	}
}, t = (e) => {
	for (let t in e) return !0;
	return !1;
}, n = /* @__PURE__ */ new WeakMap(), r = (e) => {
	let t = n.get(e);
	return t || (t = /* @__PURE__ */ new Set(), t.add(e.name.toUpperCase()), e.classifications?.forEach((e) => t.add(e.toUpperCase())), n.set(e, t)), t;
}, i = class n {
	static CREATOR(n, r = {}, i = {}) {
		let a = { ...n }, o = t(r), s = ((e = void 0, n = void 0) => {
			let i = e && t(e) ? {
				...a,
				...e
			} : a, s = o || n && t(n) ? {
				...r,
				...n
			} : void 0;
			return new i.class(i, s);
		});
		return a.CREATE = s, s.TYPE = a, i.registerGlobal !== !1 && e.registerType({
			...a,
			CREATE: s
		}), s;
	}
	static UID = (e = 8) => Math.random().toString(36).slice(-e);
	TYPE;
	state;
	classes;
	classesAreShared;
	constructor(e, t) {
		this.TYPE = e, this.classes = r(e), this.classesAreShared = !0, this.initializeState(t ?? void 0);
	}
	initializeState(e) {
		let t = e ?? {};
		this.state = {
			age: t.age ?? 0,
			color: this.TYPE.color ?? 0xffffff,
			uid: n.UID(),
			...t
		};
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
		let t = (typeof e == "string" ? e : e.name).toUpperCase();
		this.classes.has(t) || (this.unshareClasses(), this.classes.add(t));
	}
	declassify(e) {
		if (!e) return;
		let t = (typeof e == "string" ? e : e?.name).toUpperCase();
		this.classes.has(t) && (this.unshareClasses(), this.classes.delete(t));
	}
	unshareClasses() {
		this.classesAreShared &&= (this.classes = new Set(this.classes), !1);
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
}, a = class e extends i {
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
}, o = class e {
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
	tile;
	windowOffset;
	offsetOrigin = 0;
	get window() {
		let t = Array(e.WINDOW_OFFSETS.length);
		for (let e = 0; e < t.length; e++) t[e] = this.getSite(e);
		return t;
	}
	constructor(e, t) {
		e && this.makeWindow(e, t);
	}
	makeWindow(t, n) {
		this.tile = t, this.origin = t.getSiteByCoordinate(n), this.windowOffset = t.getSiteIndexByCoordinate(n) * e.WINDOW_OFFSETS.length;
	}
	getSite(e) {
		let t = this.tile.eventWindowIndexes[this.windowOffset + e];
		return t >= 0 ? this.tile.sitesArray[t] : void 0;
	}
	getSites(e) {
		return e.map((e) => this.getSite(e));
	}
	nextRandom() {
		return this.tile?.random ? this.tile.random.next() : Math.random();
	}
	randomInt(e) {
		return e <= 0 ? 0 : this.tile?.random ? this.tile.random.integerBelow(e) : ~~(Math.random() * e);
	}
	filter(e, t = void 0, n = !1) {
		if (!e) return [];
		if (n) {
			let n = 0, r;
			for (let i of e) {
				let e = this.getSite(i);
				!e || t && !e.atom.is(t) || (n++, this.nextRandom() < 1 / n && (r = i));
			}
			return r === void 0 ? [] : [r];
		}
		let r = [];
		for (let n of e) {
			let e = this.getSite(n);
			!e || t && !e.atom.is(t) || r.push(n);
		}
		return r;
	}
	randomOfType(e, t) {
		return this.random(this.filterByType(e, t));
	}
	random(e) {
		if (!e || e.length === 0) return;
		let t = e[this.randomInt(e.length)];
		return this.getSite(t) ? t : void 0;
	}
	filterByType(e, t) {
		let n = [];
		for (let r of e) {
			let e = this.getSite(r);
			e && e.atom.is(t) && n.push(r);
		}
		return n;
	}
	getSubsetIndexes(e) {
		if (!e) return [];
		let t = [];
		for (let n of e) this.getSite(n) && t.push(n);
		return t;
	}
	exists(e) {
		return !!this.getSite(e);
	}
	is(e = 0, t) {
		let n = !1, r;
		return r = typeof e == "number" ? this.getSite(e) : e, r ? (n = Array.isArray(t) ? !!t.filter((e) => r.atom.is(e)).length : r.atom.is(t), n) : !1;
	}
	any(e, t) {
		Array.isArray(e) || (e = [e]);
		for (let n of e) {
			let e = this.getSite(n);
			if (e && e.atom.is(t)) return !0;
		}
		return !1;
	}
	all(e, t) {
		Array.isArray(e) || (e = [e]);
		for (let n of e) {
			let e = this.getSite(n);
			if (!e || !e.atom.is(t)) return !1;
		}
		return !0;
	}
	howMany(e, t) {
		let n = 0;
		for (let r of e) {
			let e = this.getSite(r);
			e && e.atom.is(t) && n++;
		}
		return n;
	}
	selfIs(e) {
		return this.is(0, e);
	}
	move(e, t = void 0, n = 0) {
		let r = this.getSite(e), i = this.getSite(n);
		if (r && i) {
			let o = this.tile?.eventRecorder, s = o ? i.atom.TYPE.name : "", c = o ? r.atom.TYPE.name : "";
			return r.atom = i.atom, i.atom = t || a.CREATE(), o && o.record({
				kind: "move",
				fromIndex: n,
				from: {
					x: i.location.coordinate.x,
					y: i.location.coordinate.y
				},
				fromTypeBefore: s,
				fromTypeAfter: i.atom.TYPE.name,
				toIndex: e,
				to: {
					x: r.location.coordinate.x,
					y: r.location.coordinate.y
				},
				toTypeBefore: c,
				toTypeAfter: r.atom.TYPE.name
			}), !0;
		}
		return !1;
	}
	swap(e, t = 0) {
		let n = this.getSite(e), r = this.getSite(t);
		if (n && r) {
			let i = this.tile?.eventRecorder, a = i ? r.atom.TYPE.name : "", o = i ? n.atom.TYPE.name : "";
			return [n.atom, r.atom] = [r.atom, n.atom], i && i.record({
				kind: "swap",
				fromIndex: t,
				from: {
					x: r.location.coordinate.x,
					y: r.location.coordinate.y
				},
				fromTypeBefore: a,
				fromTypeAfter: r.atom.TYPE.name,
				toIndex: e,
				to: {
					x: n.location.coordinate.x,
					y: n.location.coordinate.y
				},
				toTypeBefore: o,
				toTypeAfter: n.atom.TYPE.name
			}), !0;
		}
		return !1;
	}
	replace(e, t) {
		let n = this.getSite(e);
		if (n) {
			let r = this.tile?.eventRecorder, i = r ? n.atom.TYPE.name : "";
			return n.atom = t, r && r.record({
				kind: "replace",
				toIndex: e,
				to: {
					x: n.location.coordinate.x,
					y: n.location.coordinate.y
				},
				toTypeBefore: i,
				toTypeAfter: n.atom.TYPE.name
			}), !0;
		}
		return !1;
	}
	mutate(e, t, n) {
		let r = this.getSite(e);
		if (r) {
			let i = this.tile?.eventRecorder, a = i ? r.atom.TYPE.name : "";
			return r.atom = n ? t(...n) : t(), i && i.record({
				kind: "mutate",
				toIndex: e,
				to: {
					x: r.location.coordinate.x,
					y: r.location.coordinate.y
				},
				toTypeBefore: a,
				toTypeAfter: r.atom.TYPE.name
			}), !0;
		}
		return !1;
	}
	mutateMany(e, t, n) {
		e.forEach((e) => {
			this.mutate(e, t, n);
		});
	}
	destroy(e = 0) {
		let t = this.getSite(e);
		if (t) {
			let n = this.tile?.eventRecorder, r = n ? t.atom.TYPE.name : "";
			return t.atom = a.CREATE(), n && n.record({
				kind: "destroy",
				toIndex: e,
				to: {
					x: t.location.coordinate.x,
					y: t.location.coordinate.y
				},
				toTypeBefore: r,
				toTypeAfter: t.atom.TYPE.name
			}), !0;
		}
		return !1;
	}
	shuffleSites(e) {
		for (var t = e.length, n, r; t !== 0;) r = this.randomInt(t), --t, n = e[t], e[t] = e[r], e[r] = n;
		return e;
	}
}, s = class {
	location;
	id;
	atom;
	ew;
	get baseAtom() {
		return this._baseAtom ||= a.CREATE(), this._baseAtom;
	}
	set baseAtom(e) {
		this._baseAtom = e;
	}
	constructor(e) {
		this.location = e, this.id = this.location.id, this.create();
	}
	create() {
		this.atom = a.CREATE();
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
}, c = class e {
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
	constructor(t, n) {
		this.id = t, this.coordinate = n ?? e.IdToCoordinate(this.id);
	}
}, l = class {
	width;
	height;
	sitesArray;
	eventWindowIndexes;
	random;
	eventRecorder = null;
	get sites() {
		if (!this._sites) {
			this._sites = /* @__PURE__ */ new Map();
			for (let e of this.sitesArray) this._sites.set(e.id, e);
		}
		return this._sites;
	}
	rands;
	cur = 0;
	isRunning = !1;
	constructor(e = 1, t = 1, n) {
		this.width = e, this.height = t, this.random = n, this.create(), this.seedRandoms();
	}
	seedRandoms() {
		this.rands = [];
		var e = /* @__PURE__ */ new Uint32Array(16e3);
		crypto.getRandomValues(e);
		for (var t = 0; t < e.length; t++) this.rands.push(e[t] % (this.width * this.height));
	}
	getSiteIndexByCoordinate(e) {
		return e.x < 0 || e.y < 0 || e.x >= this.width || e.y >= this.height ? -1 : e.x * this.height + e.y;
	}
	getSiteByXY(e, t) {
		if (!(e < 0 || t < 0 || e >= this.width || t >= this.height)) return this.sitesArray[e * this.height + t];
	}
	getSiteByCoordinate(e) {
		return this.getSiteByXY(e.x, e.y);
	}
	getSiteById(e) {
		return this.getSiteByCoordinate(c.IdToCoordinate(e));
	}
	getRandomSite() {
		return this.random ? this.getSiteByXY(this.random.integerBelow(this.width), this.random.integerBelow(this.height)) : this.getSiteByXY(~~(Math.random() * this.width), ~~(Math.random() * this.height));
	}
	getRandomSiteSeeded() {
		return this.cur > 15998 && (this.seedRandoms(), this.cur = 0), this.cur++, this.sitesArray[this.rands[this.cur]];
	}
	getRandomSiteInRange(e) {
		let t = ~~(Math.random() * (e[1] - e[0])) + e[0], n = ~~(Math.random() * (e[3] - e[2])) + e[2];
		return this.getSiteByXY(n, t);
	}
	getRandomSiteInRangeSeeded(e) {
		this.cur > 15997 && (this.seedRandoms(), this.cur = 0), this.cur++;
		let t = this.rands[this.cur] % (e[1] - e[0]) + e[0], n = this.rands[this.cur + 1] % (e[3] - e[2]) + e[2];
		return this.getSiteByXY(n, t);
	}
	create() {
		this.sitesArray = Array(this.width * this.height);
		let e = 0;
		for (let t = 0; t < this.width; t++) for (let n = 0; n < this.height; n++) {
			let r = {
				x: t,
				y: n
			}, i = new s(new c(c.CoordinateToId(r), r));
			this.sitesArray[e++] = i;
		}
		this.createEventWindowIndexes();
		for (let e of this.sitesArray) e.ew = new o(this, e.location.coordinate);
	}
	createEventWindowIndexes() {
		let e = o.WINDOW_OFFSETS;
		this.eventWindowIndexes = new Int32Array(this.sitesArray.length * e.length);
		for (let t = 0; t < this.sitesArray.length; t++) {
			let { x: n, y: r } = this.sitesArray[t].location.coordinate, i = t * e.length;
			for (let t = 0; t < e.length; t++) {
				let a = n + e[t].x, o = r + e[t].y;
				this.eventWindowIndexes[i + t] = a >= 0 && o >= 0 && a < this.width && o < this.height ? a * this.height + o : -1;
			}
		}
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
		return this.sitesArray.filter((e) => !e.atom.is("EMPTY")).forEach((t) => {
			e[t.atom.TYPE.name] || (e[t.atom.TYPE.name] = `${t.atom.TYPE.name}`), e[t.atom.TYPE.name] += `-${t.location.coordinate.x}x${t.location.coordinate.y}`;
		}), console.log(e), Object.values(e);
	}
	clear(e = void 0) {
		e ? this.sitesArray.forEach((t) => {
			t.atom.is(e) && t.mutate(a.CREATE());
		}) : this.sitesArray.forEach((e) => {
			e.mutate(a.CREATE());
		});
	}
}, u = class e {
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
	static VIRTUAL_WINDOW_OFFSETS_MAP = new Map(e.VIRTUAL_WINDOW_OFFSETS.map((e, t) => [c.CoordinateToId(e), t]));
	static ORIENTATIONS = o.ALL.map((t) => e.CREATE_VIRTUAL_TO_EW_MAP(t));
	static REVERSE_ORIENTATIONS = o.ALL.map((t) => e.CREATE_EW_TO_VIRTUAL_MAP(t));
	static CREATE_EW_TO_VIRTUAL_MAP(t) {
		let n = o.WINDOW_OFFSETS[t], r = /* @__PURE__ */ new Map();
		for (let t = 0; t < o.WINDOW_OFFSETS.length; t++) {
			let i = o.WINDOW_OFFSETS[t], a = {
				x: i.x - n.x,
				y: i.y - n.y
			}, s = c.CoordinateToId(a);
			r.set(t, e.VIRTUAL_WINDOW_OFFSETS_MAP.get(s));
		}
		return r;
	}
	static CREATE_VIRTUAL_TO_EW_MAP(t) {
		let n = o.WINDOW_OFFSETS[t], r = /* @__PURE__ */ new Map();
		for (let t = 0; t < o.WINDOW_OFFSETS.length; t++) {
			let i = o.WINDOW_OFFSETS[t], a = {
				x: i.x - n.x,
				y: i.y - n.y
			}, s = c.CoordinateToId(a);
			r.set(e.VIRTUAL_WINDOW_OFFSETS_MAP.get(s), t);
		}
		return r;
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
}, d = class {
	static CAPABILITIES = /* @__PURE__ */ new Map();
	static registerCapability(e) {
		this.CAPABILITIES.set(e.name.toUpperCase(), e);
	}
	static getCapability(e) {
		return typeof e == "string" ? this.CAPABILITIES.get(e.toUpperCase()) : this.CAPABILITIES.get(e.name.toUpperCase());
	}
}, f = class e {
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
		return !n && t.length == 2 ? t = t.split("")[Math.random() * t.length | 0] : t.length > 2 && (t = o.oneIn(2) ? t.substr(0, 1) : t.substr(1)), e.DIRECTIONS_INDEX_MAP.get(t);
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
		return o.oneIn(2) ? this.slightRight(e) : this.slightLeft(e);
	}
	static veerRandom(e) {
		return o.oneIn(2) ? this.veerRight(e) : this.veerLeft(e);
	}
	static turnRandom(e) {
		return o.oneIn(2) ? this.turnRight(e) : this.turnLeft(e);
	}
	static mapPath(t, n = 0) {
		let r = n, i = [];
		for (let n = 0; n < t.length; n++) {
			let a = u.getOrientedSiteIndex(r, e.getDirectionalMove(t[n]));
			if (!a) break;
			a !== r && (i.push(a), r = a);
		}
		return i;
	}
	static getDestinationFromPath(t, n = 0) {
		let r = e.mapPath(t, n);
		return r[r.length - 1];
	}
}, p = class {
	next() {
		return Math.random();
	}
	integerBelow(e) {
		return e <= 0 ? 0 : Math.floor(Math.random() * e);
	}
}, m = (e) => {
	if (typeof e == "number") return e >>> 0;
	let t = 0x811c9dc5;
	for (let n = 0; n < e.length; n++) t ^= e.charCodeAt(n), t = Math.imul(t, 16777619);
	return t >>> 0;
}, h = class e {
	seed;
	state;
	constructor(e = 1) {
		this.seed = e, this.state = m(e);
	}
	next() {
		let e = this.state += 0x6d2b79f5;
		return e = Math.imul(e ^ e >>> 15, e | 1), e ^= e + Math.imul(e ^ e >>> 7, e | 61), ((e ^ e >>> 14) >>> 0) / 4294967296;
	}
	integerBelow(e) {
		return e <= 0 ? 0 : Math.floor(this.next() * e);
	}
	clone() {
		let t = new e(this.seed);
		return t.state = this.state, t;
	}
}, g = new p(), _ = class t {
	types = /* @__PURE__ */ new Map();
	constructor(t = [], n = !0) {
		if (n) {
			let t = a.CREATE.TYPE ?? e.getType("EMPTY");
			t && this.registerType(t);
		}
		for (let e of t) this.registerType(e);
	}
	static fromPhysicsSet(e, n = !0) {
		return new t(e.elements, n);
	}
	registerType(e) {
		this.types.set(e.name.toUpperCase(), e);
	}
	getType(e) {
		let t = typeof e == "string" ? e.toUpperCase() : e.name.toUpperCase();
		return this.types.get(t);
	}
	hasType(e) {
		return this.getType(e) !== void 0;
	}
	listTypes() {
		return Array.from(this.types.values());
	}
}, v = (e) => {
	if (e == null) return e;
	let t = typeof e;
	if (t === "boolean" || t === "number" || t === "string") return e;
	if (t !== "function" && t !== "symbol" && t !== "bigint") {
		if (Array.isArray(e)) return e.map((e) => v(e));
		if (e instanceof Set) return Array.from(e, (e) => v(e));
		if (e instanceof Map) {
			let t = {};
			return e.forEach((e, n) => {
				let r = v(e);
				r !== void 0 && (t[String(n)] = r);
			}), t;
		}
		if (t === "object") {
			let t = {};
			for (let [n, r] of Object.entries(e)) {
				let e = v(r);
				e !== void 0 && (t[n] = e);
			}
			return t;
		}
	}
}, y = (e) => {
	let t = [];
	for (let n of e.sitesArray) {
		let e = n.atom;
		if (!e || e.isCore("EMPTY")) continue;
		let { x: r, y: i } = n.location.coordinate, a = v(e.state), o = Array.from(e.classes).sort();
		t.push({
			x: r,
			y: i,
			type: e.TYPE.name,
			state: a,
			classifications: o
		});
	}
	return {
		version: 1,
		width: e.width,
		height: e.height,
		atoms: t
	};
}, b = (t, n, r = e) => {
	if (!n || n.version !== 1) throw Error(`Unsupported tile snapshot version: ${n?.version}`);
	if (n.width !== t.width || n.height !== t.height) throw Error(`Snapshot dimensions (${n.width}x${n.height}) do not match tile dimensions (${t.width}x${t.height}).`);
	let i = [];
	for (let e of n.atoms) {
		if (e.x < 0 || e.y < 0 || e.x >= t.width || e.y >= t.height) throw Error(`Snapshot atom "${e.type}" at (${e.x}, ${e.y}) is out of bounds.`);
		let n = r.getType(e.type);
		if (!n || !n.CREATE) throw Error(`Unknown element type "${e.type}" in snapshot registry.`);
		let a = e.state ? v(e.state) : void 0, o = n.CREATE(void 0, a);
		if (a && Object.assign(o.state, a), e.classifications) {
			let t = new Set(e.classifications.map((e) => e.toUpperCase()));
			for (let e of Array.from(o.classes)) t.has(e) || o.declassify(e);
			for (let e of t) o.classes.has(e) || o.classifyAs(e);
		}
		i.push({
			x: e.x,
			y: e.y,
			atom: o
		});
	}
	t.clear();
	for (let { x: e, y: n, atom: r } of i) {
		let i = t.getSiteByXY(e, n);
		i && (i.atom = r);
	}
}, x = (t, n = e, r) => {
	let i = new l(t.width, t.height, r);
	return b(i, t, n), i;
}, S = (e) => `(${e.x},${e.y})`, C = (e) => {
	switch (e.kind) {
		case "swap": {
			let t = e.from ? S(e.from) : "origin";
			return `${e.fromTypeBefore ?? "ATOM"} at ${t} swapped with ${e.toTypeBefore} at ${S(e.to)}`;
		}
		case "move": {
			let t = e.from ? S(e.from) : "origin", n = e.fromTypeBefore ?? "ATOM", r = e.fromTypeAfter && e.fromTypeAfter !== "EMPTY" ? `, leaving ${e.fromTypeAfter}` : "";
			return `${n} at ${t} moved to ${S(e.to)} (replacing ${e.toTypeBefore})${r}`;
		}
		case "mutate": return `${e.toTypeBefore} at ${S(e.to)} mutated into ${e.toTypeAfter}`;
		case "replace": return `${e.toTypeBefore} at ${S(e.to)} was replaced with ${e.toTypeAfter}`;
		case "destroy": return `${e.toTypeBefore} at ${S(e.to)} was destroyed`;
	}
}, w = (e) => e.operations.length === 0 ? `${e.originTypeBefore} at ${S(e.origin)} took no action.` : `${e.operations.map(C).join("; ")}.`, T = class {
	_tile;
	_tick = 0;
	_lastEvent = null;
	random;
	registry;
	running = !1;
	constructor(t, n = {}) {
		this._tile = t, this.random = n.random ?? t.random ?? g, this._tile.random = this.random, this.registry = n.registry ?? e;
	}
	get tile() {
		return this._tile;
	}
	get tick() {
		return this._tick;
	}
	get lastEvent() {
		return this._lastEvent;
	}
	setRandomSource(e) {
		this.random = e, this._tile.random = e;
	}
	step(e = 1) {
		let t = [], n = this._tile.sitesArray.length;
		if (n === 0 || e <= 0) return t;
		for (let r = 0; r < e; r++) {
			let e = this.random.integerBelow(n), r = this._tile.sitesArray[e];
			t.push(this.executeSiteEvent(r));
		}
		return t;
	}
	stepAt(e) {
		let t = this._tile.getSiteByCoordinate(e);
		if (!t) throw Error(`No site exists at coordinate (${e.x}, ${e.y}).`);
		return this.executeSiteEvent(t);
	}
	stepNextActive() {
		let e = [];
		for (let t of this._tile.sitesArray) t.atom && !t.atom.isCore("EMPTY") && e.push(t);
		if (e.length === 0) return null;
		let t = e[this.random.integerBelow(e.length)];
		return this.executeSiteEvent(t);
	}
	run() {
		this.running = !0;
	}
	pause() {
		this.running = !1;
	}
	reset(e, t) {
		this.running = !1, this._tick = 0, this._lastEvent = null, t && (this.random = t), e.width !== this._tile.width || e.height !== this._tile.height ? this._tile = new l(e.width, e.height, this.random) : this._tile.random = this.random, b(this._tile, e, this.registry);
	}
	captureSnapshot() {
		return y(this._tile);
	}
	executeSiteEvent(e) {
		let t = [], n = {
			x: e.location.coordinate.x,
			y: e.location.coordinate.y
		}, r = e.atom.TYPE.name, i = this._tile.eventRecorder;
		this._tile.eventRecorder = { record(e) {
			t.push(e);
		} };
		try {
			e.atom.behave(e.ew);
		} finally {
			this._tile.eventRecorder = i;
		}
		this._tick += 1;
		let a = e.atom.TYPE.name, o = {
			tick: this._tick,
			origin: n,
			originTypeBefore: r,
			originTypeAfter: a,
			operations: t
		}, s = {
			...o,
			explanation: w(o)
		};
		return this._lastEvent = s, s;
	}
}, E = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1, D = class {
	rendererWidth;
	rendererHeight;
	tile;
	tileWidth;
	tileHeight;
	totalSites;
	siteSize;
	siteArray;
	renderSpeed = 1;
	fixedRenderSpeed = 1;
	renderMultiplier = 1;
	view;
	pointerDown = !1;
	curSelectedElementFunction;
	selectedSite;
	mouseEnabled = !0;
	brushSize = 1;
	sourceCanvas;
	sourceContext;
	displayContext;
	pixels;
	imageData;
	lastColors;
	animationFrame = 0;
	running = !1;
	constructor(e, t, n) {
		this.tile = e, this.rendererWidth = t, this.rendererHeight = n, this.tileWidth = this.tile.width, this.tileHeight = this.tile.height, this.totalSites = this.tileWidth * this.tileHeight, this.siteSize = this.rendererWidth / this.tileWidth, this.siteArray = e.sitesArray;
	}
	async init() {
		this.initializeCanvas(), this.initializeClickArea(), this.startRendering();
	}
	initializeCanvas() {
		this.sourceCanvas = document.createElement("canvas"), this.sourceCanvas.width = this.tileWidth, this.sourceCanvas.height = this.tileHeight, this.sourceContext = this.sourceCanvas.getContext("2d", { alpha: !1 }), this.view = document.createElement("canvas"), this.view.width = this.rendererWidth, this.view.height = this.rendererHeight, this.view.style.touchAction = "none", this.displayContext = this.view.getContext("2d", { alpha: !1 }), this.displayContext.imageSmoothingEnabled = !0;
		let e = new ArrayBuffer(this.totalSites * 4);
		this.pixels = new Uint32Array(e), this.imageData = new ImageData(new Uint8ClampedArray(e), this.tileWidth, this.tileHeight), this.lastColors = new Uint32Array(this.totalSites), this.lastColors.fill(0xffffffff), this.updatePixels(!0);
	}
	setRenderMultiplier(e) {
		this.renderMultiplier = e, this.renderSpeed = this.totalSites * e, this.fixedRenderSpeed = this.totalSites * e;
	}
	startRendering() {
		if (this.running) return;
		this.running = !0;
		let e = () => {
			this.running && (this.render(), this.animationFrame = requestAnimationFrame(e));
		};
		this.animationFrame = requestAnimationFrame(e);
	}
	deconstruct() {
		this.running = !1, this.animationFrame && cancelAnimationFrame(this.animationFrame), this.view.remove();
	}
	render() {
		let e = this.fixedRenderSpeed;
		for (let t = 0; t < e; t++) {
			let { atom: e, ew: t } = this.tile.getRandomSiteSeeded();
			e.behave(t);
		}
		this.updatePixels(), this.sourceContext.putImageData(this.imageData, 0, 0), this.displayContext.drawImage(this.sourceCanvas, 0, 0, this.rendererWidth, this.rendererHeight);
	}
	updatePixels(e = !1) {
		let t = 0;
		for (let n = 0; n < this.tileHeight; n++) for (let r = 0; r < this.tileWidth; r++, t++) {
			let i = r * this.tileHeight + n, a = this.tile.sitesArray[i].atom.state.color;
			if (!e && this.lastColors[i] === a) continue;
			this.lastColors[i] = a;
			let o = a >> 16 & 255, s = a >> 8 & 255, c = a & 255;
			this.pixels[t] = E ? 255 << 24 | c << 16 | s << 8 | o : o << 24 | s << 16 | c << 8 | 255;
		}
	}
	initializeClickArea() {
		this.view.addEventListener("pointerdown", (e) => {
			this.pointerDown = !0, this.view.setPointerCapture(e.pointerId), this.handleClick(e);
		}), this.view.addEventListener("pointerup", (e) => {
			this.pointerDown = !1, this.view.hasPointerCapture(e.pointerId) && this.view.releasePointerCapture(e.pointerId);
		}), this.view.addEventListener("pointermove", (e) => this.handleClick(e));
	}
	getSitesFromCanvasXY(e, t, n = 1) {
		let r = [], i = this.getSiteFromCanvasXY(e, t);
		if (!i) return r;
		switch (n) {
			case 5: r.push(...o.LAYER4.map((e) => i.ew.getSite(e)));
			case 4: r.push(...o.LAYER3.map((e) => i.ew.getSite(e)));
			case 3: r.push(...o.LAYER2.map((e) => i.ew.getSite(e)));
			case 2: r.push(...o.LAYER1.map((e) => i.ew.getSite(e)));
			case 1: r.push(i);
		}
		return r.filter((e) => e);
	}
	getSiteFromCanvasXY(e, t) {
		return this.tile.getSiteByXY(Math.floor(e / this.siteSize), Math.floor(t / this.siteSize));
	}
	handleClick(e) {
		if (!this.mouseEnabled || !this.pointerDown) return;
		let t = this.view.getBoundingClientRect(), n = (e.clientX - t.left) / t.width * this.rendererWidth, r = (e.clientY - t.top) / t.height * this.rendererHeight;
		this.getSitesFromCanvasXY(n, r, this.brushSize).forEach((e) => this.addAtom(e));
	}
	addAtom(e) {
		this.selectedSite = e, e && this.curSelectedElementFunction && (e.atom = this.curSelectedElementFunction());
	}
	clear() {
		this.tile.clear();
	}
}, O = class {
	static NAME = "WAYFINDING";
	static REVERSE(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", f.reverse(t));
	}
	static SLIGHT_LEFT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", f.slightLeft(t));
	}
	static VEER_LEFT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", f.veerLeft(t));
	}
	static TURN_LEFT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", f.turnLeft(t));
	}
	static SLIGHT_RIGHT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", f.slightRight(t));
	}
	static VEER_RIGHT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", f.veerRight(t));
	}
	static TURN_RIGHT(e) {
		let { heading: t } = e.state;
		t && e.wr("heading", f.turnRight(t));
	}
	static SLIGHT_RANDOMLY(e) {
		o.oneIn(2) ? this.SLIGHT_LEFT(e) : this.SLIGHT_RIGHT(e);
	}
	static VEER_RANDOMLY(e) {
		o.oneIn(2) ? this.VEER_LEFT(e) : this.VEER_RIGHT(e);
	}
	static TURN_RANDOMLY(e) {
		o.oneIn(2), this.TURN_RIGHT(e);
	}
	static SET_DIRECTION(e, t) {
		e.wr("heading", t);
	}
	static MOVE_IN_DIRECTION(e, t, n, r = "EMPTY", i) {
		typeof n == "string" && (n = [n]);
		let o = n.map((e) => f.getDirectionalMove(e, !0));
		if (!o.length) return !1;
		for (let n of o) if (r === "ANY" || e.is(n, r)) {
			let r = e.move(n, i ?? a.CREATE());
			return r && t.wr("location", n), r;
		}
	}
	static MOVE_DIRECTIONALLY(e, t, n = "EMPTY", r) {
		let { heading: i } = t.state;
		if (i) {
			let o = f.getDirectionalMove(i, !0);
			if (n === "ANY" || e.is(o, n)) {
				let n = e.move(o, r ?? a.CREATE());
				return n && t.wr("location", o), n;
			}
		}
		return !1;
	}
	static SWAP_IN_DIRECTION(e, t, n, r = "EMPTY") {
		let { heading: i } = t.state;
		typeof n == "string" && (n = [n]);
		let a = n.map((e) => f.getDirectionalMove(e, !0));
		for (let n of a) if (r === "ANY" || e.is(n, r)) {
			let r = e.swap(n);
			return r && t.wr("location", n), r;
		}
	}
	static SWAP_DIRECTIONALLY(e, t, n = "EMPTY") {
		let { heading: r } = t.state;
		if (r) {
			let i = f.getDirectionalMove(r, !0);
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
}, k = class e {
	static GRID = e.MAKE_REPEATER(o.DIAGONAL4WAY);
	static SMALL_GRID = e.MAKE_REPEATER(o.DIAGONAL4WAY, 4);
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
}, A = class {
	static MAKE_DECAY(e, t = 1) {
		return (n, r) => {
			let { age: i } = r.state;
			i > e && o.oneIn(t) && n.destroy();
		};
	}
	static DECAY(e, t, n, r = 1) {
		let { age: i } = t.state;
		return i > n && o.oneIn(r) ? (e.destroy(), !0) : !1;
	}
}, j = class {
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
		return o.oneIn(5) && e.is(3, t) && e.is(10, n) && e.swap(10), !0;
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
		if (t.length > n.length) throw Error("fromSet must be less than or equal to length of toSet");
		let r = /* @__PURE__ */ new Map();
		return t.forEach((e, t) => r.set(e, n[t])), (i, a) => {
			let s = a.state.repelTypes ?? e, c = i.filter(t, s), l = i.filter(n, "EMPTY");
			if (c.length && l.length) {
				let e = !1;
				return c.forEach((t) => {
					if (!e) {
						let n = r.get(t);
						if (l.includes(n)) e = i.move(n, void 0, t);
						else {
							let n = o.RANDOM(l);
							e = i.move(n, void 0, t);
						}
					}
				}), e;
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
		if (t.length > n.length) throw Error("fromSet must be less than or equal to length of toSet");
		return (r, i) => {
			let a = i.state.repelTypes ?? e, s = r.filter(t, a), c = r.filter(n, "EMPTY");
			if (s.length && c.length) {
				let e = !1;
				return s.forEach((t) => {
					e ||= r.move(o.RANDOM(c));
				}), e;
			}
			return !1;
		};
	}
	static MAKE_ATTRACTOR(e, t = o.ALLADJACENT) {
		return (n, r) => {
			let i = r.state.attractTypes ?? e, a = r.state.swapTypes ?? ["EMPTY"], s = n.filter(t, i);
			if (s.length) {
				let e = o.RANDOM(s), t = f.getInFront(f.indexToDirection(e), !0), r = n.filter(t, a);
				if (r.length) return r.sort((t, n) => Math.abs(e - t) - Math.abs(e - n)).slice(~~(r.length / 2)), n.swap(o.RANDOM(r));
			}
			return !1;
		};
	}
}, M = class e {
	static DOWN = e.CREATE(o.S);
	static SIDE = e.CREATE([6, 8]);
	static SLIP = e.CREATE(o.EQUATOR);
	static SINK = e.CREATE([
		...o.S,
		6,
		8
	], "WATER");
	static FLOAT = e.CREATE([
		...o.N,
		5,
		7
	], "WATER");
	static PATROL = e.CREATE(o.ADJACENT4WAY);
	static PATROL_8 = e.CREATE(o.ADJACENT8WAY);
	static CREATE(e, t = "EMPTY") {
		return (n, r = 1) => {
			if (!o.oneIn(r)) return !1;
			let i = n.filter(e, t, !0)?.[0];
			return i !== void 0 && n.swap(i);
		};
	}
}, N = class e extends i {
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
		super.behave(e), M.PATROL(e);
	}
}, P = class e extends i {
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
		let n = t.filter(o.ADJACENT4WAY, null, !0)[0];
		if (t.is(n, "EMPTY")) {
			let r = o.oneIn(this.state.pDREG_CREATE), i = o.oneIn(this.state.pRES_CREATE);
			r ? t.move(n, e.CREATE()) : i ? t.move(n, N.CREATE()) : t.swap(n);
		} else (t.is(n, "DREG") && o.oneIn(this.state.pDREG_DESTROY) || o.oneIn(this.state.pANY_DESTROY)) && t.move(n);
	}
}, F = class e extends i {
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
		super.behave(t), t.replace(o.RANDOM(o.ADJACENT4WAY), e.CREATE({ color: (this.rd("color") + 512) % 0xffffff }));
	}
}, I = class e extends i {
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
		let n = t.filterByType(o.ADJACENT8WAY, "FORKBOMB");
		n.length && t.mutateMany(n, e.CREATE, [{ color: (this.rd("color") + 2048) % 0xffffff }, {}]), A.DECAY(t, this, 40);
		let r = t.filterByType(o.ADJACENT8WAY, "ANTIFORKBOMB");
		r.length && o.oneIn(2) && t.mutateMany(r, e.CREATE, [{ color: (this.rd("color") + 1024) % 0xaaffff }, { age: this.state.age - 1 }]);
	}
}, L = class e extends i {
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
		let t = f.directionToIndex(f.turnLeft(this.state.heading)), n = f.directionToIndex(f.turnRight(this.state.heading)), r = f.getInFront(this.state.heading);
		switch (e.is(r[0], "SWAPLINE") && e.destroy(), this.state.phase) {
			case "BUILD":
				let i = f.getInFront(f.veerLeft(this.state.heading)), a = f.getInFront(f.veerRight(this.state.heading));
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
				let o = f.getInFront(f.turnLeft(f.veerLeft(this.state.heading))).slice(0, 2), s = f.getInFront(f.turnRight(f.veerRight(this.state.heading))).slice(0, 2);
				e.any([
					...r,
					...o,
					...s
				], "SWAPLINE") || O.SWAP_DIRECTIONALLY(e, this, "ANY"), e.getSite(r[0]) || (this.state.phase = "DIE");
				break;
			case "DIE": e.destroy();
		}
	}
}, R = class extends i {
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
}, z = class e extends i {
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
	static MOVABLE_WALL_GRID = R.CREATOR({
		name: "MOVABLE WALL GRID",
		class: R,
		color: 1184018,
		groups: ["Structural"]
	}, {
		buildPath: o.DIAGONAL4WAY,
		atomizer: e.MOVABLE_WALL
	});
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(e) {
		super.behave(e), e.selfIs("DECAYABLE") && A.DECAY(e, this, this.state.lifeSpan ?? 100, 2);
	}
}, B = class e extends i {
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
		let t = e.filterByType(o.ALLADJACENT, "LIVING WALL");
		t.length > (this.state.regenMap?.length ?? 0) && (this.state.regenMap = t.map((t) => [t, e.getSite(t).atom.TYPE.CREATE]), this.state.color = this.TYPE.color - this.state.regenMap.length * 6);
	}
	regen(e) {
		this.state.regenMap?.length && this.state.regenMap.forEach((t) => {
			e.is(t[0], "EMPTY") && e.mutate(t[0], t[1]);
		});
	}
}, V = class e extends i {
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
	static SAND_GRID = R.CREATOR({
		name: "SAND GRID",
		class: R,
		color: 1184018,
		groups: ["Environment"]
	}, {
		buildPath: o.DIAGONAL4WAY,
		atomizer: e.CREATE,
		totalSteps: 40
	});
	static BUBBLE = j.CREATE("SAND", o.S_QUADRANT, "EMPTY", o.N_QUADRANT);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {}
	behave(t) {
		super.behave(t), M.DOWN(t) || M.SIDE(t), t.selfIs("BUBBLY") && e.BUBBLE(t), t.selfIs("FLOATS") ? M.FLOAT(t, 1.25) : M.SINK(t);
	}
}, H = class e extends i {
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
	static WATER_GRID = R.CREATOR({
		name: "WATER GRID",
		class: R,
		color: 1184018,
		groups: ["Environment"]
	}, {
		buildPath: o.DIAGONAL4WAY,
		atomizer: e.CREATE,
		totalSteps: 40
	});
	static WATER_LINE = R.CREATOR({
		name: "WATER LINE",
		class: R,
		color: 1184018,
		groups: ["Environment"]
	}, {
		buildPath: [1, 4],
		atomizer: e.CREATE
	});
	static DO_BUBBLE = j.CREATE("WATER", o.S_QUADRANT, "EMPTY", o.N_QUADRANT);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.classifyAs("WATER");
	}
	behave(t) {
		super.behave(t), M.DOWN(t) || M.SLIP(t), t.selfIs("BUBBLY") && e.DO_BUBBLE(t);
	}
}, U = class e extends i {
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
	static GOOP_GRID = R.CREATOR({
		name: "GOOP GRID",
		class: R,
		color: 1184018,
		groups: ["Goopy Stuff"]
	}, {
		buildPath: o.DIAGONAL4WAY,
		atomizer: e.LIFE_GOOP,
		totalSteps: 40
	});
	static ATTRACT = j.MAKE_ATTRACTOR(["GOOP"], [
		...o.LAYER2,
		...o.LAYER3,
		...o.LAYER4
	]);
	static AVOID = j.MAKE_AVOIDER(["GOOP"], [...o.LAYER1], [
		...o.LAYER2,
		...o.LAYER3,
		...o.LAYER4
	]);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.stickyType || (this.state.stickyType = ["GOOP"]), this.state.attractor = j.MAKE_ATTRACTOR(this.state.stickyType, [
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
		]), this.state.avoider = j.MAKE_AVOIDER(this.state.stickyType, [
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
		super.behave(t), t.filterByType(o.ALLADJACENT, [...this.state.stickyType, "GOOP"]).length, !this.state.attractor(t, this) && !this.state.avoider(t, this) && e.ATTRACT(t, this);
	}
}, W = class e extends i {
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
			e.filter(o.ALLADJACENT, t).forEach((t) => {
				O.DIRECT(e, t, this.state.pointing);
			});
		}), e.selfIs("DECAYABLE") && A.DECAY(e, this, this.state.lifeSpan ?? 100, 2);
	}
}, G = class e extends i {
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
	static LOOP_WALL = z.CREATOR({
		name: "LOOP WALL",
		class: z,
		color: 6689177,
		classifications: ["DECAYABLE", "MOVABLE"]
	}, { lifeSpan: 150 });
	static LOOP_DIRECTOR = (e) => W.DIRECTORS_MAP.get(f.turnRight(e))({ classifications: ["LOOP DIRECTOR", "DECAYABLE"] }, { lifeSpan: 100 });
	static REPEL_DIRECTIONAL = j.MAKE_REPELLER(["DIRECTIONAL"], [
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
			...f.getLeft(this.state.heading, !0),
			f.getDirectionalMove(f.veerLeft(this.state.heading), !0),
			f.getDirectionalMove(f.veerRight(this.state.heading), !0),
			f.getDirectionalMove(f.turnRight(this.state.heading), !0),
			f.getDirectionalMove(f.turnLeft(this.state.heading), !0)
		].forEach((n) => {
			t.is(n, "EMPTY") && t.replace(n, e.LOOP_WALL());
		});
	}
	behave(t) {
		super.behave(t), e.REPEL_DIRECTIONAL(t, this), t.selfIs("WONKY") ? this.behaveAsWonky(t) : this.behaveAsLooper(t);
	}
	behaveAsLooper(t) {
		if (!this.state.heading) O.SET_DIRECTION(this, f.RANDOM(f.DIRECTIONS_PRIMARY)), this.state.moves = 0;
		else {
			let n = this.state.moves % 2 != 0, r;
			this.makeBigTail(t), n && (r = e.LOOP_DIRECTOR(this.state.heading)), O.MOVE_DIRECTIONALLY(t, this, [
				"LOOP WALL",
				"LOOP DIRECTOR",
				"EMPTY"
			], r), this.state.moves++, this.state.moves % 8 == 0 && O.VEER_RIGHT(this);
		}
	}
	behaveAsWonky(e) {
		this.state.heading ? (O.MOVE_DIRECTIONALLY(e, this, ["DECAY WALL", "EMPTY"], W.DIRECTORS_MAP.get(f.turnRight(this.state.heading))({ classifications: ["DECAY WALL", "DECAYABLE"] }, { lifeSpan: 50 })), this.state.age % 5 == 0 && O.SLIGHT_RIGHT(this)) : (O.SET_DIRECTION(this, f.RANDOM(f.DIRECTIONS)), this.state.moves = 0);
	}
}, K = class e extends i {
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
}, q = class e extends i {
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
		super.behave(e), e.selfIs("DECAYABLE") && A.DECAY(e, this, this.state.lifeSpan ?? 50, 2), this.state.heading || O.SET_DIRECTION(this, f.RANDOM()), O.MOVE_DIRECTIONALLY(e, this);
	}
}, J = class {
	static SENSE(e, t, n = o.ALLADJACENT, r = 1, i = 1) {
		let a = e.howMany(n, t);
		return !(a < r || a > i);
	}
	static SIGNAL(e, t, n) {
		let r = o.RANDOM(o.LAYER3);
		e.is(r, "EMPTY") && e.mutate(r, q.CREATE, [{}, {
			heading: f.indexToDirection(r),
			signalType: t,
			message: n
		}]);
	}
	static RECEIVE_SIGNAL(e, t, n = o.ALLADJACENT) {
		let r = e.filter(n, "SIGNAL", !0)?.[0];
		if (!r) return null;
		let i = e.getSite(r)?.atom, a = i.state.message;
		if (a.senderId === t.state.uid) return null;
		let s = f.reverse(i.state.heading);
		return e.destroy(r), {
			...a,
			signalDirection: s
		};
	}
}, Y = class e extends i {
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
	static BIRD_WING = z.CREATOR({
		name: "BIRD WING",
		class: z,
		color: 3836895,
		classifications: [
			"DECAYABLE",
			"BIRD",
			"DIRECTABLE",
			"TAIL"
		]
	}, { lifeSpan: 2 });
	static FLY_TAIL = z.CREATOR({
		name: "FLY TAIL",
		class: z,
		color: 0x991144,
		classifications: ["DECAYABLE", "TAIL"]
	}, { lifeSpan: 10 });
	static MOSQUITO_TAIL = z.CREATOR({
		name: "MOSQUITO TAIL",
		class: z,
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
			let t = f.getInFront(this.state.heading)[0];
			e.is(t, "MOVABLE") && j.MAKE_REPELLER(["MOVABLE"], [t], e.shuffleSites([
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
				O.SET_DIRECTION(this, f.RANDOM());
				return;
			}
			if (J.SENSE(e, "WALL", o.ADJACENT8WAY)) {
				this.state.senseCount++, this.state.senseCount > 1 && (J.SIGNAL(e, "BECKON", {
					senderId: this.state.uid,
					senderType: this.TYPE,
					signalType: "BECKON",
					message: "hey"
				}), this.state.senseCount = 0);
				return;
			}
			let t = J.RECEIVE_SIGNAL(e, this, o.ALLADJACENT);
			if (t && (console.log(t), this.state.heading = t.signalDirection), !e.exists(f.getInFront(this.state.heading)[0])) {
				O.REVERSE(this), O.SLIGHT_RANDOMLY(this);
				return;
			}
			O.MOVE_DIRECTIONALLY(e, this) || O.SLIGHT_RANDOMLY(this);
		}
	}
	behaveAsFly(t) {
		this.state.heading ? ([f.getDirectionalMove(f.turnRight(this.state.heading), !0), f.getDirectionalMove(f.turnLeft(this.state.heading), !0)].forEach((n) => {
			t.is(n, "EMPTY") && t.replace(n, e.FLY_TAIL());
		}), O.MOVE_DIRECTIONALLY(t, this, "EMPTY", e.FLY_TAIL()), o.oneIn(2) && O.SLIGHT_RANDOMLY(this)) : O.SET_DIRECTION(this, f.RANDOM());
	}
	behaveAsMosquito(t) {
		this.state.heading ? (O.MOVE_DIRECTIONALLY(t, this, "EMPTY", e.MOSQUITO_TAIL()), O.SLIGHT_RANDOMLY(this)) : O.SET_DIRECTION(this, f.RANDOM());
	}
	behaveAsBird(t) {
		if (!this.state.heading) O.SET_DIRECTION(this, f.RANDOM());
		else {
			let n = t.filter(o.ALLADJACENT, "BIRD", !0)[0];
			n && (this.state.heading = t.getSite(n).atom.state.heading ?? this.state.heading), [f.getDirectionalMove(f.turnRight(this.state.heading), !0), f.getDirectionalMove(f.turnLeft(this.state.heading), !0)].forEach((n) => {
				t.is(n, "EMPTY") && t.replace(n, e.BIRD_WING({}, { heading: this.state.heading }));
			}), O.MOVE_DIRECTIONALLY(t, this, "EMPTY") ? o.oneIn(4) && O.SLIGHT_RANDOMLY(this) : O.REVERSE(this);
		}
	}
	behaveAsFlocker(e) {
		if (console.log("flocker"), !this.state.heading) {
			O.SET_DIRECTION(this, f.RANDOM());
			return;
		}
		if (!e.exists(f.getInFront(this.state.heading)[0])) {
			O.REVERSE(this), O.SLIGHT_RANDOMLY(this);
			return;
		}
		let t = e.filter(f.getInFront(this.state.heading, !0), "FLCOKER", !0)?.[0];
		t ? this.state.heading = e.getSite(t).atom.state.heading : o.oneIn(100) && O.SLIGHT_RANDOMLY(this);
		let n = e.filter(f.getBehind(this.state.heading, !0), "FLOCKER", !1);
		n.length > 0 && n.forEach((t) => {
			e.getSite(t).atom.state.heading = this.state.heading;
		}), O.MOVE_DIRECTIONALLY(e, this) || O.SLIGHT_RANDOMLY(this), this.state.setColor();
	}
	behaveAsSwampData(e) {
		this.state.heading ? (e.filter(f.getInFront(this.state.heading), "EMPTY").length && O.REVERSE(this), o.oneIn(10) && (O.SWAP_DIRECTIONALLY(e, this, "SWAMP"), O.SLIGHT_RANDOMLY(this))) : O.SET_DIRECTION(this, f.RANDOM());
	}
	blazeTrail(e) {
		if (this.state.heading) {
			let t = f.getInFront(f.turnLeft(this.state.heading))[1], n = f.getInFront(f.turnRight(this.state.heading))[1];
			e.is(t, "EMPTY") ? e.mutate(t, z.MOVABLE_WALL) : e.is(t, "MOVABLE WALL") && e.mutate(t, a.CREATE), e.is(n, "EMPTY") ? e.mutate(n, z.MOVABLE_WALL) : e.is(n, "MOVABLE WALL") && e.mutate(n, a.CREATE);
		}
	}
}, X = class e extends i {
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
			...o.LAYER1,
			...o.LAYER2,
			...o.LAYER3
		], ["EMPTY", "DIRECTOR"]);
		t.length > 0 && e.mutateMany(t, z.CREATE);
		let n = e.filterByType(o.LAYER4, "EMPTY");
		if (n.length > 0 && n.forEach((t) => {
			let n = f.indexToDirection(t), r = f.turnLeft(n);
			e.mutate(t, W.DIRECTORS_MAP.get(r));
		}), o.oneIn(1e3)) {
			let t = e.filterByType(o.LAYER4, "DIRECTOR");
			e.destroy(e.random(t));
		}
	}
}, Z = class e extends i {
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
			this.state.heading = f.RANDOM(f.DIRECTIONS);
			return;
		}
		let t = e.filterByType(o.ALLADJACENT, this.state?.directableTypes ?? ["DIRECTABLE"]);
		if (t.length > 0) {
			let n = t[0], r = O.DIRECT(e, n, this.state?.pointing ?? f.reverse(this.state.heading));
			if (this.state.once && r) {
				e.destroy(0);
				return;
			}
		}
		this.state.heading && (O.MOVE_DIRECTIONALLY(e, this, this.state.direction) || (this.state.heading = f.slightRandom(this.state.heading)));
	}
}, Q = class e extends i {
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
		let t = e.filterByType(o.ADJACENT8WAY, "SWAMP WORKER");
		e.filterByType(o.ALLADJACENT, "OFSWAMP").length < o.ALLADJACENT.length * .4 || t.length ? e.mutate(0, $.CREATE) : this.state.heading ? O.SWAP_DIRECTIONALLY(e, this, "SWAMP") ? O.VEER_RIGHT(this) : O.SLIGHT_RIGHT(this) : O.SET_DIRECTION(this, f.RANDOM(f.DIRECTIONS_PRIMARY));
	}
}, $ = class e extends i {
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
	static BOG = z.CREATOR({
		name: "BOG",
		class: z,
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
		let n = t.filterByType(o.ADJACENT8WAY, "SWAMPLING"), r = t.filterByType(o.ADJACENT8WAY, "OFSWAMP"), i = t.filterByType(o.ALLADJACENT, "SWAMP");
		!this.state.made && i.length === o.ALLADJACENT.length ? (this.state.made = !0, t.mutate(0, Q.CREATE)) : n.length > 0 ? (this.state.age = 0, o.oneIn(6) && this.grow(t)) : t.selfIs("DECAYABLE") && r.length < 7 ? A.DECAY(t, this, this.state.lifeSpan) && t.mutate(0, e.BOG) : this.state.age = 0;
	}
	grow(e) {
		let t = e.filterByType(o.ADJACENT4WAY, "EMPTY");
		t.length && e.mutate(e.random(t), this.TYPE.CREATE);
	}
}, ee = class e extends i {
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
		if (super.behave(e), this.state.heading) e.filterByType(o.ADJACENT8WAY, "EMPTY").length > 1 && O.SLIGHT_RIGHT(this), O.SWAP_DIRECTIONALLY(e, this, "SWAMP"), o.oneIn(1.5) && O.SLIGHT_RIGHT(this);
		else {
			O.SET_DIRECTION(this, f.RANDOM());
			let t = e.filterByType(o.ADJACENT8WAY, "EMPTY");
			t.length && e.mutateMany(t, $.CREATE);
		}
	}
}, te = class e extends i {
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
		super.behave(e), this.state.heading ? (O.MOVE_DIRECTIONALLY(e, this), O.SLIGHT_RANDOMLY(this)) : O.SET_DIRECTION(this, f.RANDOM());
		let t = e.filter(o.ALLADJACENT, "FORKBOMB", !0);
		t.length && e.mutate(t[0], I.CREATE);
	}
}, ne = class e extends i {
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
					O.MOVE_IN_DIRECTION(t, this, e);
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
			this.isRoot() && this.state.stasus && o.oneIn(4) && this.canMove(t) && t.swap(o.RANDOM(e.CELL_WANDER_MAP.get(0)), 0), this.isEnd() && this.classifyAs("HC3-END");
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
		return !(this.isEnd() || e.filter(o.ALLADJACENT, this.localType()).length === 4);
	}
	shouldMove(t) {
		let n = t.filter(e.CELL_SITES, "EMPTY");
		if (n.length) {
			let r = o.RANDOM(n), i = e.CELL_WANDER_MAP.get(r), a = t.filter(i, this.localType()).filter((e) => t.getSite(e).atom.state.hops < this.state.hops);
			if (a.length) {
				let t = o.RANDOM(a);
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
}, re = class e extends i {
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
		let t = Math.min(...e.filter(o.ADJACENT8WAY, "EMPTY"));
		if (t && t !== 1e400) {
			let n = e.move(t, this.makeGrowSegment(t));
			return n && (this.state.growCount--, this.state.behind = o.OPPOSITES[t]), n;
		}
		return !1;
	}
	move(e) {
		if (this.state?.status === "HELD") return !1;
		if (!this.state.heading) O.SET_DIRECTION(this, f.RANDOM());
		else if (o.oneIn(2)) {
			let t = f.getDirectionalMove(this.state.heading, !0), n = !1;
			return e.is(t, "EMPTY") && (n = e.move(t, this.makeGrowTemp(t))), this.state?.status !== "DIRECTED" && o.oneIn(10) && O.SLIGHT_RANDOMLY(this), n ? this.state.behind = o.OPPOSITES[t] : O.SLIGHT_RANDOMLY(this), n;
		}
		return !1;
	}
}, ie = class e extends i {
	static CREATE = e.CREATOR({
		name: "WORMTRAP",
		class: e,
		color: 8930542,
		groups: ["Structural"]
	});
	static BUILDER = R.CREATOR({
		name: "WORM TRAP WALL",
		class: R,
		color: 1184018,
		groups: ["Misc"]
	}, {
		buildPath: [4],
		totalSteps: 5,
		atomizer: z.CREATE,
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
					t.mutateMany([2, 3], z.CREATE), this.state.status = "DONE";
					return;
				}
		}
		t.selfIs("DECAYABLE") && A.DECAY(t, this, this.state.lifeSpan ?? 100, 2);
	}
	captureWorm(e) {
		let t = e.filter([
			1,
			5,
			6,
			9
		], "SWAPWORM");
		if (t.length > 0) {
			let n = e.getSite(o.RANDOM(t)).atom, r = e.filter([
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
			return e.mutateMany(r, z.CREATE), n.state.status = "DIRECTED", this.state.status = "HOLDING", !0;
		}
		return !1;
	}
}, ae = class e extends i {
	static CREATE = e.CREATOR({
		name: "MESHNET",
		symbol: "MNT",
		class: e,
		color: 0xee2211,
		groups: ["MFM"]
	});
	static ATTRACT = j.MAKE_ATTRACTOR(["MESHNET"], o.ALLADJACENT);
	static AVOID = j.MAKE_AVOIDER(["MESHNET"], [
		...o.LAYER1,
		...o.LAYER2,
		...o.LAYER3
	], [
		...o.LAYER4,
		...o.LAYER4,
		...o.LAYER4
	]);
	constructor(e, t = {}) {
		super(e, t), this.init();
	}
	init() {
		this.state.homeostasis = 5, this.state.inactivityCounter = 0;
	}
	behave(t) {
		super.behave(t), this.state.hasData || this.state.hadData ? this.state.inactivityCounter = 0 : this.state.inactivityCounter++;
		let n = t.filterByType([...o.LAYER1, ...o.ADJACENT8WAY], "MESHNET"), r = t.filterByType(o.ALLADJACENT, "MESHNET");
		if (r.length > 1) this.state.color = 65280;
		else {
			this.state.color = 0xee2211, e.ATTRACT(t, this) || t.swap(t.random(o.ALLADJACENT));
			return;
		}
		if (r.length === 0) {
			e.ATTRACT(t, this) || t.swap(t.random(o.ALLADJACENT));
			return;
		}
		if (n.length > 0) {
			e.AVOID(t, this);
			return;
		}
		let i = t.filterByType(o.ADJACENT8WAY, "RES");
		if (i.length > 0) t.destroy(i[0]), this.state.hasData = !0, this.state.hadData = !0;
		else if (this.state.hasData) {
			if (this.state.color = 0xffbb33, r.length > 0) {
				let e = t.getSite(o.RANDOM(r)).atom;
				e.state.hasData || (this.state.hasData = !1, this.state.hadData = !0, e.state.hasData = !0);
			}
		} else this.state.hadData && !this.state.hasData && (this.state.color = 0), this.state.inactivityCounter > 1e3 && (this.state.inactivityCounter = 0, t.swap(t.random(o.ALLADJACENT)));
	}
};
export { I as AntiForkBomb, K as Bein, k as Build, R as Builder, D as CanvasGridRenderer, d as CapabilityRegistry, P as DReg, A as Decay, Z as DirectionalDirector, W as Director, X as DirectorWall, i as Element, e as ElementRegistry, a as Empty, o as EventWindow, F as ForkBomb, U as Goop, ne as HardCell3, B as LivingWall, G as Looper, p as MathRandomSource, ae as MeshNet, j as Repel, N as Res, V as Sand, _ as ScopedElementRegistry, h as SeededRandomSource, te as Sentry, q as Signal, T as SimulationController, s as Site, $ as Swamp, Q as SwampWorker, ee as Swampling, M as Swap, L as SwapLine, re as SwapWorm, l as Tile, u as VirtualEventWindow, z as Wall, Y as Wanderer, H as Water, f as Wayfinder, O as Wayfinding, ie as WormTrap, y as captureTileSnapshot, x as createTileFromSnapshot, g as defaultRandomSource, w as explainSimulationEvent, C as explainSimulationOperation, b as restoreTileSnapshot };
