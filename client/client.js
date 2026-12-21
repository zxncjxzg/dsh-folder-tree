window.__ModuleLoader__.load({
	id: "@zxncjxzg/dsh-folder-tree",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let _deepseek_ai_dsh_client_store = require("@deepseek-ai/dsh-client-store");
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		let _deepseek_ai_cordis = require("@deepseek-ai/cordis");
		let react_jsx_runtime = require("react/jsx-runtime");
		let react = require("react");
		/**
		* Insert a plugin stylesheet, or refresh the text of its existing tag.
		* The module can reload without recreating the document; skipping an
		* existing tag leaves the previous release's CSS in place.
		* @param tagId - value of data-plugin-css.
		* @param css - stylesheet text.
		* @param plugin - value of data-plugin.
		*/
		function syncPluginStyle(tagId, css, plugin) {
			if (typeof document === "undefined") return;
			const existing = document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]");
			if (existing !== null) {
				if (existing.textContent !== css) existing.textContent = css;
				return;
			}
			const tag = document.createElement("style");
			tag.dataset.plugin = plugin;
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		//#region lib/types/client/contract/slots.js
		/**
		* Bind the row's render occurrence into the entries' `useMenuOpenState` hook:
		* the owner supplies its open-state pair as the occurrence's `hookContext`,
		* and the hook hands that pair back.
		* @param _standard - framework standard props (unused).
		* @param state - the menu's open-state pair from the render occurrence.
		* @returns the hook the entry calls.
		*/
		const menuOpenStateFactory = (_standard, state) => () => state;
		//#endregion
		//#region lib/types/client/shortcuts.js
		/**
		* Create the private browser request source shared by commands and controls.
		* @returns observable state and its complete mutation callbacks.
		*/
		function createWorkspaceShortcutControls() {
			const state = (0, _deepseek_ai_dsh_client_store.createSnapshotStore)({
				searchRequest: 0,
				addRequested: false,
				directoryBusy: false,
				renameTarget: null
			});
			return {
				state,
				search: () => {
					state.set({
						...state.getSnapshot(),
						searchRequest: state.getSnapshot().searchRequest + 1
					});
				},
				add: () => {
					state.set(state.getSnapshot().directoryBusy ? state.getSnapshot() : {
						...state.getSnapshot(),
						addRequested: true
					});
				},
				closeAdd: () => {
					state.set({
						...state.getSnapshot(),
						addRequested: false
					});
				},
				directoryBusy: (busy) => {
					state.set({
						...state.getSnapshot(),
						directoryBusy: busy
					});
				},
				rename: (sessionId, currentTitle) => {
					state.set({
						...state.getSnapshot(),
						renameTarget: {
							sessionId,
							currentTitle
						}
					});
				},
				closeRename: () => {
					state.set({
						...state.getSnapshot(),
						renameTarget: null
					});
				}
			};
		}
		/**
		* Register navigation commands against the existing workspace owner.
		* Rename requires a nonblank main Conversation with no modal obscuring it.
		* @param ctx - plugin context with the shortcut, locale, and model services.
		* @param navigation - session creation and forking from the pointer controls' navigation service.
		* @param controls - browser-owned opening requests.
		* @param archiveSession - shared archive action, including running-work confirmation and notices.
		* @param reportForkFailure - publish a classified failure through the frame-wide notice channel.
		*/
		function installWorkspaceShortcuts(ctx, navigation, controls, archiveSession, reportForkFailure) {
			const t = ctx.locale.bind("workspace");
			const current = () => Object.values(ctx.sessions.list.getSnapshot().byId).find((row) => (row.retainedBy.mainView ?? 0) > 0);
			const addReason = () => ctx.slots.entries("dsh-folder-tree.directoryFlow").length === 0 ? t("shortcut.noPicker") : controls.state.getSnapshot().directoryBusy ? t("shortcut.directoryBusy") : null;
			const register = (id, label, aliases, code, modifiers, webModifiers, resolve) => {
				ctx.effect(() => ctx.shortcuts.register({
					id,
					label,
					aliases,
					defaults: {
						"desktop:macos": {
							code,
							modifiers
						},
						"desktop:windows": {
							code,
							modifiers
						},
						"desktop:linux": {
							code,
							modifiers
						},
						"web:macos": {
							code,
							modifiers: webModifiers
						},
						"web:windows": {
							code,
							modifiers: webModifiers
						}
					},
					regions: ["page", "editable"],
					modals: [],
					resolve
				}), `ui-workspace: ${id}`);
			};
			register("session.new", () => t("session.new"), ["new session", "new chat"], "KeyN", ["primary"], ["primary", "alt"], () => ({
				status: "handled",
				run: () => {
					navigation.startSession();
				}
			}));
			register("session.search", () => t("search.sessions.aria"), ["search sessions"], "KeyK", ["primary"], ["primary", "alt"], () => ({
				status: "handled",
				run: controls.search
			}));
			register("workspace.add", () => t("workspace.add"), ["add workspace", "open folder"], "KeyO", ["primary"], ["primary", "alt"], () => {
				const reason = addReason();
				return reason === null ? {
					status: "handled",
					run: controls.add
				} : {
					status: "blocked",
					reason
				};
			});
			register("session.rename", () => t("rename.session.title"), ["rename session"], "KeyG", ["primary", "alt"], ["primary", "alt"], (context) => {
				const target = current();
				return target === void 0 || target.blank || context.modal !== null || ctx.layout.panelInfo.getSnapshot().activePanelId !== null ? {
					status: "blocked",
					reason: t("shortcut.noSession")
				} : {
					status: "handled",
					run: () => {
						controls.rename(target.id, target.title?.trim() ?? "");
					}
				};
			});
			register("session.fork", () => t("menu.fork"), ["fork session"], "KeyF", ["primary", "alt"], ["primary", "shift"], () => {
				const target = current();
				if (target === void 0) return {
					status: "blocked",
					reason: t("shortcut.noSession")
				};
				if (target.blank) return {
					status: "blocked",
					reason: t("shortcut.noCompletedTurn")
				};
				return {
					status: "handled",
					run: () => {
						navigation.forkSession(target.id).catch((error) => {
							const unavailable = error instanceof Error && error.name === "SessionForkError" && error.rpcError.code === "session/fork-unavailable";
							reportForkFailure(unavailable ? "unavailable" : "failed");
							if (!unavailable) console.warn("session fork rejected:", error);
						});
					}
				};
			});
			register("session.archive", () => t("menu.archiveSession"), ["archive session"], "KeyA", ["primary", "shift"], ["primary", "alt"], () => {
				const target = current();
				return target === void 0 ? {
					status: "blocked",
					reason: t("shortcut.noSession")
				} : {
					status: "handled",
					run: () => {
						archiveSession(target.id);
					}
				};
			});
		}
		//#endregion
		//#region ../../util/values/src/partial-json.ts
		/**
		* Lazily scanned view of one JSON object's top-level fields, built from text
		* that may still be streaming or from an already parsed object. Nothing is
		* scanned until a reader asks; the view remembers every question it answered
		* and reports changed answers when the owner refreshes for publication.
		* Used for model tool-call arguments: a row reads the fields it
		* cares about at whatever granularity it displays, at every stage of the call.
		* @module @deepseek-ai/dsh-util-values/src/partial-json
		*/
		const SIMPLE_ESCAPES = {
			"\"": "\"",
			"\\": "\\",
			"/": "/",
			b: "\b",
			f: "\f",
			n: "\n",
			r: "\r",
			t: "	"
		};
		const CONTENT_ESCAPE = /[\\\u0000-\u001f]/u;
		function isWhitespace(c) {
			return c === " " || c === "\n" || c === "\r" || c === "	";
		}
		function isHex(c) {
			return c >= "0" && c <= "9" || c >= "a" && c <= "f" || c >= "A" && c <= "F";
		}
		(class PartialArguments {
			/** The view of a call with no arguments available. */
			static EMPTY = PartialArguments.fromObject({});
			/**
			* View finished argument text without scanning it until a reader asks.
			* @param text - the complete argument JSON text.
			* @returns a sealed view.
			*/
			static fromText(text) {
				const view = new PartialArguments();
				view.append(text);
				view.sealed = true;
				return view;
			}
			/**
			* View an already parsed argument payload, such as a PTC dispatch object.
			* @param value - the parsed argument value.
			* @returns a sealed view; a non-object payload has no fields.
			*/
			static fromObject(value) {
				const view = new PartialArguments();
				view.object = typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
				view.sealed = true;
				return view;
			}
			/**
			* The source: text so far or a parsed object, plus whether it can still grow.
			* These are the only enumerable fields, so two views over the same source
			* compare equal structurally however far each has been read.
			*/
			chunks = [];
			object;
			sealed = false;
			#ends = [];
			#size = 0;
			#consumed = 0;
			#mode = "root";
			#escape = false;
			#keyStart = 0;
			#keyEscaped = false;
			#key = "";
			#current = null;
			#nestedEnds = [];
			#nestedInString = false;
			#invalidAt;
			#invalidValue = false;
			#entries = /* @__PURE__ */ new Map();
			#order = [];
			#reads = /* @__PURE__ */ new Map();
			/** Whether this view rejects further appends; does not scan text or register reads. */
			get isSealed() {
				return this.sealed;
			}
			/** Whether indexing or a content read found invalid JSON; unread value contents are not validated. */
			get invalid() {
				this.scan();
				return this.#mode === "invalid" || this.#invalidValue;
			}
			/**
			* Retain streamed argument text without scanning or comparing observed answers.
			* @param fragment - the text following every fragment appended before.
			*/
			append(fragment) {
				if (this.sealed) throw new Error("PartialArguments: cannot append to a sealed view");
				if (fragment.length === 0) return;
				this.chunks.push(fragment);
				this.#size += fragment.length;
				this.#ends.push(this.#size);
			}
			/**
			* Reconcile a streamed prefix with authoritative complete text without joining the fragments.
			* @param text - the final argument text, which replaces missing or conflicting deltas.
			* @returns this view sealed with its caches retained when every character matches; otherwise a new sealed view.
			*/
			settle(text) {
				if (this.object !== void 0 || text.length !== this.#size) return PartialArguments.fromText(text);
				let offset = 0;
				for (const chunk of this.chunks) {
					if (!text.startsWith(chunk, offset)) return PartialArguments.fromText(text);
					offset += chunk.length;
				}
				this.chunks = text.length === 0 ? [] : [text];
				this.#ends = text.length === 0 ? [] : [text.length];
				this.sealed = true;
				return this;
			}
			/**
			* Compare observed answers and advance their publication baseline. Unread views remain unscanned.
			* @returns whether any observed answer changed since its first read or the preceding refresh.
			*/
			refresh() {
				if (this.#reads.size === 0) return false;
				this.scan();
				let changed = false;
				let completions = false;
				for (const read of this.#reads.values()) {
					if (read.completion) {
						completions = true;
						continue;
					}
					changed = this.refreshRead(read) || changed;
				}
				if (completions) {
					for (const read of this.#reads.values()) if (read.completion) changed = this.refreshRead(read) || changed;
				}
				if (this.sealed) this.#reads.clear();
				return changed;
			}
			refreshRead(read) {
				const now = read.answer();
				if (Object.is(now, read.last)) return false;
				read.last = now;
				return true;
			}
			/**
			* Check whether no further fields can arrive.
			* @returns whether the outer object closed, indexing failed, or the view is sealed; unread values are not validated.
			*/
			closed() {
				return this.remember("closed", "", () => this.closedNow());
			}
			/**
			* List discovered fields in first-appearance order.
			* @returns top-level keys seen so far, in first-appearance order.
			*/
			keys() {
				return this.remember("keys", "", () => this.keysNow(), (keys) => keys.length);
			}
			/**
			* Check whether a top-level field has appeared.
			* @param key - argument name.
			* @returns whether the field has appeared (a string opened or another value began).
			*/
			has(key) {
				return this.remember("has", key, () => this.hasNow(key));
			}
			/**
			* Check whether a field's closing delimiter has arrived, without validating its contents.
			* @param key - argument name.
			* @returns whether its delimiter arrived and no content reader has reported an error for this value.
			*/
			complete(key) {
				return this.remember("complete", key, () => this.completeNow(key));
			}
			/**
			* Read string length without materializing its text.
			* @param key - argument name.
			* @param options - change granularity for a streaming string.
			* @returns decoded UTF-16 length of the string field so far; undefined when absent or not a string.
			*/
			stringLength(key, options) {
				const step = Math.max(1, Math.floor(options?.step ?? 1));
				const offset = options?.offset ?? 0;
				return this.remember(`length:${step}:${offset}`, key, () => this.lengthNow(key), (length) => length === void 0 ? void 0 : Math.ceil((length + offset) / step));
			}
			/**
			* Check a string against a decoded UTF-16 length limit without materializing it.
			* @param key - argument name.
			* @param maxLength - decoded UTF-16 limit, floored to at least zero.
			* @returns whether the string is longer than the limit; false when absent or not a string.
			*/
			stringExceeds(key, maxLength) {
				const limit = Math.max(0, Math.floor(maxLength));
				return this.remember(`exceeds:${limit}`, key, () => (this.lengthNow(key, limit + 1) ?? 0) > limit);
			}
			/**
			* Read a decoded string, including a streaming prefix.
			* @param key - argument name.
			* @returns the string field's decoded text so far; undefined when absent or not a string.
			*/
			text(key) {
				return this.remember("text", key, () => this.textNow(key));
			}
			/**
			* Read at most the first decoded UTF-16 units of a string.
			* @param key - argument name.
			* @param maxLength - maximum decoded UTF-16 length, floored to at least one.
			* @returns the bounded string prefix; undefined when absent or not a string.
			*/
			textPrefix(key, maxLength) {
				const limit = Math.max(1, Math.floor(maxLength));
				return this.remember(`prefix:${limit}`, key, () => this.textPrefixNow(key, limit));
			}
			/**
			* Read a completed non-string argument.
			* @param key - argument name.
			* @returns the parsed non-string value once it closed; undefined while open, absent, or a string.
			*/
			value(key) {
				return this.remember("value", key, () => this.valueNow(key));
			}
			/** Answer a question and, on a streaming view, remember it for change detection. */
			remember(kind, key, read, comparison) {
				this.scan();
				const result = read();
				if (!this.sealed) {
					const id = `${kind}/${key}`;
					if (!this.#reads.has(id)) this.#reads.set(id, {
						completion: kind === "complete",
						answer: comparison === void 0 ? read : () => comparison(read()),
						last: comparison === void 0 ? result : comparison(result)
					});
				}
				return result;
			}
			closedNow() {
				return this.sealed || this.#mode === "closed" || this.#mode === "invalid";
			}
			keysNow() {
				return this.object === void 0 ? this.#order : Object.keys(this.object);
			}
			hasNow(key) {
				return this.object === void 0 ? this.#entries.has(key) : Object.hasOwn(this.object, key);
			}
			completeNow(key) {
				if (this.object !== void 0) return Object.hasOwn(this.object, key);
				const entry = this.#entries.get(key);
				return entry !== void 0 && entry.end >= 0 && (entry.kind === "string" ? entry.invalidAt === void 0 : !entry.invalid);
			}
			lengthNow(key, limit = Number.POSITIVE_INFINITY) {
				if (this.object !== void 0) {
					const field = Object.hasOwn(this.object, key) ? this.object[key] : void 0;
					return typeof field === "string" ? field.length : void 0;
				}
				const entry = this.#entries.get(key);
				if (entry?.kind !== "string") return void 0;
				if (entry.text !== void 0 && entry.text.at === entry.end) return entry.text.length;
				const read = entry.length ??= {
					at: entry.start,
					length: 0,
					text: ""
				};
				this.readString(entry, read, limit, false);
				return read.length;
			}
			textNow(key) {
				if (this.object !== void 0) {
					const field = Object.hasOwn(this.object, key) ? this.object[key] : void 0;
					return typeof field === "string" ? field : void 0;
				}
				const entry = this.#entries.get(key);
				if (entry?.kind !== "string") return void 0;
				if (entry.text === void 0 && entry.end >= 0 && entry.needsDecoding && entry.invalidAt === void 0) {
					let text;
					try {
						text = JSON.parse(`"${this.slice(entry.start, entry.end)}"`);
					} catch (_error) {}
					if (text !== void 0) entry.text = {
						at: entry.end,
						length: text.length,
						text
					};
				}
				const read = entry.text ??= {
					at: entry.start,
					length: 0,
					text: ""
				};
				this.readString(entry, read, Number.POSITIVE_INFINITY, true);
				return read.text;
			}
			textPrefixNow(key, maxLength) {
				if (this.object !== void 0) {
					const field = Object.hasOwn(this.object, key) ? this.object[key] : void 0;
					return typeof field === "string" ? field.slice(0, maxLength) : void 0;
				}
				const entry = this.#entries.get(key);
				if (entry?.kind !== "string") return void 0;
				const prefixes = entry.prefixes ??= /* @__PURE__ */ new Map();
				let read = prefixes.get(maxLength);
				if (read === void 0) {
					read = {
						at: entry.start,
						length: 0,
						text: ""
					};
					prefixes.set(maxLength, read);
				}
				this.readString(entry, read, maxLength, true);
				return read.text;
			}
			valueNow(key) {
				if (this.object !== void 0) {
					if (!Object.hasOwn(this.object, key)) return void 0;
					const field = this.object[key];
					return typeof field === "string" ? void 0 : field;
				}
				const entry = this.#entries.get(key);
				if (entry?.kind !== "value" || entry.end < 0 || entry.invalid) return void 0;
				if (entry.parsed === void 0) try {
					entry.parsed = JSON.parse(this.slice(entry.start, entry.end));
				} catch (_error) {
					entry.invalid = true;
					this.#invalidValue = true;
				}
				return entry.parsed;
			}
			chunkAt(at) {
				let low = 0;
				let high = this.#ends.length;
				while (low < high) {
					const mid = low + high >>> 1;
					if (this.#ends[mid] <= at) low = mid + 1;
					else high = mid;
				}
				return low;
			}
			/** Materialize only a requested range, never the cumulative source. */
			slice(start, end) {
				if (start >= end) return "";
				const first = this.chunkAt(start);
				const last = this.chunkAt(end - 1);
				const base = first === 0 ? 0 : this.#ends[first - 1];
				if (first === last) return this.chunks[first].slice(start - base, end - base);
				const parts = [this.chunks[first].slice(start - base)];
				for (let i = first + 1; i < last; i++) parts.push(this.chunks[i]);
				parts.push(this.chunks[last].slice(0, end - this.#ends[last - 1]));
				return parts.join("");
			}
			readString(entry, read, limit, materialize) {
				const end = Math.min(entry.end < 0 ? this.#consumed : entry.end, entry.invalidAt ?? Number.POSITIVE_INFINITY, this.#invalidAt ?? Number.POSITIVE_INFINITY);
				if (!entry.needsDecoding) {
					const length = Math.min(end - read.at, limit - read.length);
					if (length <= 0) return;
					if (materialize) read.text += this.slice(read.at, read.at + length);
					read.at += length;
					read.length += length;
					return;
				}
				let chunkIndex = this.chunkAt(read.at);
				while (read.at < end && read.length < limit) {
					const base = chunkIndex === 0 ? 0 : this.#ends[chunkIndex - 1];
					const chunk = this.chunks[chunkIndex];
					const remaining = chunk.slice(read.at - base, Math.min(chunk.length, end - base));
					const boundary = remaining.search(CONTENT_ESCAPE);
					const length = Math.min(boundary < 0 ? remaining.length : boundary, limit - read.length);
					if (length > 0) {
						if (materialize) read.text += remaining.slice(0, length);
						read.at += length;
						read.length += length;
						if (read.at === base + chunk.length) chunkIndex++;
						continue;
					}
					const type = remaining.length > 1 ? remaining[1] : read.at + 1 < end ? this.chunks[chunkIndex + 1][0] : void 0;
					let decoded;
					let width = 2;
					if (remaining[0] === "\\" && type === void 0 && entry.end < 0) return;
					if (remaining[0] === "\\" && type === "u") {
						const hex = this.slice(read.at + 2, Math.min(end, read.at + 6));
						let valid = true;
						for (let i = 0; i < hex.length; i++) if (!isHex(hex[i])) valid = false;
						if (valid) {
							if (hex.length < 4 && entry.end < 0) return;
							if (hex.length === 4) decoded = String.fromCharCode(Number.parseInt(hex, 16));
						}
						width = 6;
					} else if (remaining[0] === "\\" && type !== void 0) decoded = SIMPLE_ESCAPES[type];
					if (decoded === void 0) {
						entry.invalidAt = read.at;
						this.#invalidValue = true;
						return;
					}
					if (materialize) read.text += decoded;
					read.length++;
					read.at += width;
					while (chunkIndex < this.chunks.length && read.at >= this.#ends[chunkIndex]) chunkIndex++;
				}
			}
			/** Locate new field ranges without decoding or parsing their contents. */
			scan() {
				if (this.object !== void 0 || this.#consumed === this.#size) return;
				for (let i = this.chunkAt(this.#consumed); i < this.chunks.length && this.#invalidAt === void 0; i++) {
					const pending = this.chunks[i];
					const base = i === 0 ? 0 : this.#ends[i - 1];
					for (let index = this.#consumed - base; index < pending.length && this.#mode !== "invalid"; index++) {
						if (this.#mode === "string" || this.#mode === "nested" && this.#nestedInString) {
							const end = this.stringBoundary(pending, index);
							this.#consumed += end - index;
							index = end;
							if (index === pending.length) break;
						}
						this.step(pending[index], this.#consumed);
						this.#consumed++;
					}
				}
			}
			/** Only raw quotes and their preceding backslash runs can terminate a string. */
			stringBoundary(fragment, start) {
				let at = start;
				while (true) {
					const quote = fragment.indexOf("\"", at);
					const end = quote < 0 ? fragment.length : quote;
					if (this.#mode === "string") {
						const entry = this.#current;
						if (!entry.needsDecoding && CONTENT_ESCAPE.test(fragment.slice(at, end))) entry.needsDecoding = true;
					}
					let slashStart = end;
					while (slashStart > at && fragment[slashStart - 1] === "\\") slashStart--;
					const escaped = (end - slashStart) % 2 === 1 !== (slashStart === at && this.#escape);
					this.#escape = quote < 0 && escaped;
					if (quote < 0 || !escaped) return end;
					at = quote + 1;
				}
			}
			step(c, at) {
				switch (this.#mode) {
					case "root":
						if (isWhitespace(c)) return;
						if (c === "{") {
							this.#mode = "key-or-end";
							return;
						}
						this.fail();
						return;
					case "key-or-end":
						if (isWhitespace(c)) return;
						if (c === "}") {
							this.#mode = "closed";
							return;
						}
						if (c === "\"") {
							this.beginKey(at);
							return;
						}
						this.fail();
						return;
					case "key-only":
						if (isWhitespace(c)) return;
						if (c === "\"") {
							this.beginKey(at);
							return;
						}
						this.fail();
						return;
					case "key":
						this.stepKey(c, at);
						return;
					case "colon":
						if (isWhitespace(c)) return;
						if (c === ":") {
							this.#mode = "value";
							return;
						}
						this.fail();
						return;
					case "value":
						this.beginValue(c, at);
						return;
					case "string": {
						const entry = this.#current;
						entry.end = at;
						this.#current = null;
						this.#mode = "comma-or-end";
						return;
					}
					case "scalar":
						this.stepScalar(c, at);
						return;
					case "nested":
						this.stepNested(c, at);
						return;
					case "comma-or-end":
						if (isWhitespace(c)) return;
						if (c === ",") {
							this.#mode = "key-only";
							return;
						}
						if (c === "}") {
							this.#mode = "closed";
							return;
						}
						this.fail();
						return;
					case "closed":
						if (isWhitespace(c)) return;
						this.fail();
						return;
					/* v8 ignore next 2 -- scan() stops stepping once the view is invalid. */
					case "invalid": return;
					/* v8 ignore next 2 -- Every scanner mode has a handler above. */
					default: assertNever$1(this.#mode);
				}
			}
			fail() {
				this.#invalidAt = this.#consumed;
				this.#mode = "invalid";
				this.#current = null;
			}
			beginKey(at) {
				this.#mode = "key";
				this.#keyStart = at + 1;
				this.#keyEscaped = false;
				this.#escape = false;
			}
			stepKey(c, at) {
				if (c < " ") {
					this.fail();
					return;
				}
				if (this.#escape) {
					this.#escape = false;
					return;
				}
				if (c === "\\") {
					this.#escape = true;
					this.#keyEscaped = true;
					return;
				}
				if (c !== "\"") return;
				const raw = this.slice(this.#keyStart, at);
				if (this.#keyEscaped) try {
					this.#key = JSON.parse(`"${raw}"`);
				} catch (_error) {
					this.fail();
					return;
				}
				else this.#key = raw;
				this.#mode = "colon";
			}
			open(entry) {
				if (!this.#entries.has(this.#key)) this.#order.push(this.#key);
				this.#entries.set(this.#key, entry);
				this.#current = entry;
			}
			beginValue(c, at) {
				if (isWhitespace(c)) return;
				if (c === "\"") {
					this.open({
						kind: "string",
						start: at + 1,
						end: -1,
						needsDecoding: false,
						invalidAt: void 0,
						length: void 0,
						text: void 0,
						prefixes: void 0
					});
					this.#escape = false;
					this.#mode = "string";
					return;
				}
				if (c === "}" || c === "," || c === ":" || c === "]") {
					this.fail();
					return;
				}
				this.open({
					kind: "value",
					start: at,
					end: -1,
					parsed: void 0,
					invalid: false
				});
				if (c === "{" || c === "[") {
					this.#mode = "nested";
					this.#nestedEnds = [c === "{" ? "}" : "]"];
					this.#nestedInString = false;
					this.#escape = false;
					return;
				}
				this.#mode = "scalar";
			}
			stepScalar(c, at) {
				if (c !== "," && c !== "}" && !isWhitespace(c)) return;
				this.closeValue(at);
				this.#mode = c === "," ? "key-only" : c === "}" ? "closed" : "comma-or-end";
			}
			stepNested(c, at) {
				if (this.#nestedInString) {
					this.#nestedInString = false;
					return;
				}
				if (c === "\"") {
					this.#nestedInString = true;
					return;
				}
				if (c === "{" || c === "[") {
					this.#nestedEnds.push(c === "{" ? "}" : "]");
					return;
				}
				if (c === "}" || c === "]") {
					if (this.#nestedEnds.pop() !== c) {
						this.fail();
						return;
					}
					if (this.#nestedEnds.length === 0) {
						this.closeValue(at + 1);
						this.#mode = "comma-or-end";
					}
				}
			}
			closeValue(end) {
				const entry = this.#current;
				entry.end = end;
				this.#current = null;
			}
		});
		//#endregion
		//#region ../../util/values/src/index.ts
		/**
		* Mark an unreachable closed-union branch.
		* @param value - impossible value; an unhandled typed variant fails at the call site.
		* @param context - optional switch-site label included in the failure message.
		* @returns never; a runtime value that escaped its type always throws.
		*/
		function assertNever$1(value, context) {
			const rendered = JSON.stringify(value) ?? String(value);
			throw new Error(`unreachable variant${context ? ` in ${context}` : ""}: ${rendered}`);
		}
		//#endregion
		//#region ../../util/workspace-path/src/index.ts
		/** Whether a path uses a Windows drive or UNC prefix. */
		function isWindowsStylePath(value) {
			return /^[A-Za-z]:[/\\]/.test(value) || value.startsWith("\\\\");
		}
		/**
		* Abbreviate a POSIX home directory for display.
		* @param path - Absolute or already-short display path.
		* @param home - Host account home; absent skips abbreviation.
		* @returns `~` or `~/…` for the POSIX home and its descendants, otherwise `path`.
		*/
		function abbreviateHomePath(path, home) {
			if (home === void 0 || home === "") return path;
			if (isWindowsStylePath(path) || isWindowsStylePath(home)) return path;
			const root = home.replace(/\/+$/, "");
			if (root === "" || root === "/") return path;
			if (path.replace(/\/+$/, "") === root) return "~";
			if (path.startsWith(`${root}/`)) return `~${path.slice(root.length)}`;
			return path;
		}
		/**
		* Read the final non-empty segment of a Workspace path for display.
		* Workspace-label surfaces use this helper instead of deriving another basename.
		* @param path - Workspace directory path using POSIX or Windows separators.
		* @returns the final segment, or an empty string for a separator-only path.
		*/
		function workspaceTitleOf(path) {
			const trimmed = path.replace(/[/\\]+$/, "");
			const separator = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
			return trimmed.slice(separator + 1);
		}
		/**
		* Resolve the Workspace browser group that owns one Session.
		* @param workspaces - authoritative Workspace membership.
		* @param sessionId - Session whose browser group is required.
		* @returns owning Workspace id, or {@link UNGROUPED_KEY} when no Workspace accounts for it.
		*/
		function owningGroupKey(workspaces, sessionId) {
			return workspaces.find((workspace) => workspace.sessionIds.includes(sessionId))?.workspaceId ?? "";
		}
		function mainSessionId(list) {
			return Object.values(list.byId).find((session) => (session.retainedBy.mainView ?? 0) > 0)?.id;
		}
		/**
		* Directory display label: basename of the path (both separators accepted).
		* Ungrouped-bucket fallback for surfaces without a workspace title.
		* @param cwd - directory path, or undefined for the ungrouped bucket.
		* @returns basename, the raw cwd when it has no basename, or an empty ungrouped marker.
		*/
		function workspaceLabel(cwd) {
			if (cwd === void 0 || cwd === "") return "";
			const base = workspaceTitleOf(cwd);
			return base !== "" ? base : cwd;
		}
		/**
		* Project known account members by current Session recency.
		* @param sessionIds - authoritative account membership.
		* @param summaries - current Session summaries; members without a summary are omitted until it arrives.
		* @returns known members newest first, with Session identity as the deterministic tie-break.
		*/
		function orderByRecency(sessionIds, summaries) {
			return sessionIds.flatMap((id) => {
				const summary = summaries[id];
				if (summary === void 0) return [];
				return [{
					id,
					rank: summary.updatedAt
				}];
			}).sort((a, b) => {
				if (a.rank !== b.rank) return b.rank - a.rank;
				return a.id < b.id ? -1 : 1;
			}).map((member) => member.id);
		}
		/**
		* Reconcile a browser-local manual order with current account membership.
		* New ordinary forks precede their sources without changing saved entries' relative order.
		* @param memberIds - authoritative account membership.
		* @param savedOrder - previously saved browser-local order.
		* @param summaries - current Session metadata; unknown new members wait for their summaries.
		* @param rowState - global pin and archive membership; only account members can supplement the order.
		* @returns saved relative positions plus missing members ordered by pin, fork source, recency, and archive status.
		*/
		function reconcileManualOrder(memberIds, savedOrder, summaries, rowState) {
			const members = new Map(memberIds.map((id) => [id, id]));
			const included = /* @__PURE__ */ new Set();
			const ordered = [];
			for (const key of savedOrder ?? []) {
				const id = members.get(key);
				if (id === void 0 || included.has(key)) continue;
				ordered.push(id);
				included.add(key);
			}
			const archived = new Set(rowState?.archivedSessionIds);
			const pins = [];
			for (const sessionId of rowState?.pinnedSessionIds ?? []) {
				const id = members.get(sessionId);
				if (id === void 0 || included.has(id) || archived.has(id) || summaries[id] === void 0) continue;
				pins.push(id);
				included.add(id);
			}
			const ordinary = [];
			const archives = [];
			for (const id of orderByRecency([...members.values()].filter((id) => !included.has(id)), summaries)) if (archived.has(id)) archives.push(id);
			else ordinary.push(id);
			const result = [
				...pins,
				...ordered,
				...ordinary,
				...archives
			];
			const pending = new Set(ordinary);
			const placeFork = (id) => {
				if (!pending.delete(id)) return;
				const parentId = summaries[id]?.parentId;
				if (parentId === void 0 || parentId === id || !result.includes(parentId)) return;
				placeFork(parentId);
				result.splice(result.indexOf(id), 1);
				result.splice(result.indexOf(parentId), 0, id);
			};
			for (const id of [...ordinary].reverse()) placeFork(id);
			return result;
		}
		/**
		* Keep the selected provisional New Session ahead of either base order.
		* @param order - recency or reconciled manual order.
		* @param currentBlank - selected blank Session in this account, when present.
		* @returns a copy with the selected blank first and no duplicate slot.
		*/
		function pinCurrentBlank(order, currentBlank) {
			if (currentBlank === void 0) return [...order];
			return [currentBlank, ...order.filter((id) => id !== currentBlank)];
		}
		/**
		* Ordinary sessions are visible; among blank sessions, only the current one
		* is visible. Subagent children use their parent header catalog; archived
		* sessions follow the archived filter, while their accounting slots remain
		* either way so unarchiving restores position.
		*/
		function sessionVisible(session, current, archived, archivedFilter) {
			if (session.origin === "subagent") return false;
			if (session.blank && session.id !== current) return false;
			switch (archivedFilter) {
				case "default": return !archived.has(session.id);
				case "show": return true;
				case "only": return archived.has(session.id);
				/* v8 ignore next 2 -- closed-union backstop; only reached if the filter is forged */
				default: return assertNever$1(archivedFilter);
			}
		}
		/**
		* Keep the visible New Session placeholder first, then partition pinned and
		* ordinary rows without changing either partition's caller order.
		*/
		function sectionMembers(members, pinned, archived) {
			const placeholders = [];
			const leading = [];
			const rest = [];
			for (const member of members) if (member.blank) placeholders.push(member);
			else if (!archived.has(member.id) && pinned.has(member.id)) leading.push(member);
			else rest.push(member);
			return [
				...placeholders,
				...leading,
				...rest
			];
		}
		/**
		* A blank session is the selected Workspace's provisional New Session row;
		* its canonical title never enters search (blank rows are query-excluded)
		* and the renderer localizes its display label. Unnamed history also yields an
		* empty title for localization and does not match a directory-name title search.
		*/
		function sessionTitle(session) {
			return session.blank ? "" : session.title?.trim() ?? "";
		}
		/** Build one group without projecting session lineage into presentation. */
		function buildGroup(key, workspaceId, cwd, createdAt, label, members) {
			return {
				key,
				workspaceId,
				cwd,
				createdAt,
				label,
				sessions: [...members]
			};
		}
		/** Apply a stored Ungrouped order and append newly loose Sessions by recency. */
		function orderedUngrouped(members, stored, summaries) {
			const byId = new Map(members.map((session) => [session.id, session]));
			return (stored === void 0 ? orderByRecency(members.map((session) => session.id), summaries) : reconcileManualOrder(members.map((session) => session.id), stored, summaries)).flatMap((id) => {
				const session = byId.get(id);
				/* v8 ignore next -- ids are projected exclusively from the members used to build byId. */
				return session === void 0 ? [] : [session];
			});
		}
		/**
		* Group Sessions by Workspace: one group per caller-ordered entity, with
		* members resolved from caller-ordered sessionIds. Sessions outside every
		* Workspace trail in the browser-local Ungrouped order, which falls back to
		* recency before that order is initialized.
		*/
		function groupByWorkspace(list, workspaces, archived, archivedFilter, ungroupedOrder) {
			const current = mainSessionId(list);
			const groups = [];
			const accounted = /* @__PURE__ */ new Set();
			for (const workspace of workspaces) {
				const members = [];
				for (const id of workspace.sessionIds) {
					const summary = list.byId[id];
					if (summary === void 0) continue;
					accounted.add(id);
					if (!sessionVisible(summary, current, archived, archivedFilter)) continue;
					members.push(summary);
				}
				if (archivedFilter === "only" && members.length === 0) continue;
				groups.push(buildGroup(workspace.workspaceId, workspace.workspaceId, workspace.path, Date.parse(workspace.createdAt), workspace.title, members));
			}
			const stray = list.ids.map((id) => list.byId[id]).filter((s) => s !== void 0 && !accounted.has(s.id) && sessionVisible(s, current, archived, archivedFilter));
			if (stray.length > 0) groups.push(buildGroup("", void 0, void 0, void 0, "", orderedUngrouped(stray, ungroupedOrder, list.byId)));
			return groups;
		}
		/** Keep navigation presentation independent from domain-owned interaction objects. */
		function visiblePendingKind(kind) {
			switch (kind) {
				case "approval":
				case "plan-review":
				case "question": return kind;
				default: return;
			}
		}
		function runningChildCount(list, parentId, statuses) {
			return list.projectionsBySession[parentId]?.values.subagentCatalog?.reduce((count, child) => count + ((statuses.get(child.id)?.running ?? list.byId[child.id]?.running) === true ? 1 : 0), 0) ?? 0;
		}
		/** Sessions in a group that are actively doing something (streaming, sub-agents, or waiting on a person). */
		function isSessionRunning(node) {
			return node.running === true || (node.runningSubagentCount ?? 0) > 0 || node.pendingInteraction !== void 0;
		}
		function countRunning(nodes) {
			let count = 0;
			for (const node of nodes) if (isSessionRunning(node)) count += 1;
			return count;
		}
		/** Finished sessions whose result has not been read yet. */
		function countCompleted(nodes) {
			let count = 0;
			for (const node of nodes) if (node.completed === true && !isSessionRunning(node)) count += 1;
			return count;
		}
		function sumBy(nodes, pick) {
			let count = 0;
			for (const node of nodes) count += pick(node);
			return count;
		}
		function sessionNode(s, list, statuses, pinned, archived) {
			const status = statuses.get(s.id);
			const pendingInteraction = visiblePendingKind(status?.pendingInteraction?.kind);
			return {
				id: s.id,
				title: sessionTitle(s),
				blank: s.blank,
				running: status?.running ?? s.running,
				runningSubagentCount: runningChildCount(list, s.id, statuses),
				completed: status?.completionUnread === true,
				pinned: !archived.has(s.id) && pinned.has(s.id),
				archived: archived.has(s.id),
				updatedAt: s.updatedAt,
				...pendingInteraction === void 0 ? {} : { pendingInteraction }
			};
		}
		/**
		* Derive the workspace browser groups with every session as a top-level row.
		*
		* Every group shows, except that the archived-only filter drops groups
		* without visible members; sessions populate under expanded groups with
		* pinned rows leading in the selected local order. Blank sessions are
		* excluded except for the selected provisional New Session row; archived
		* sessions keep their slots and appear per the archived filter. Content
		* search lives outside this derivation (see {@link deriveSearchResults}).
		* @param list - sessions list snapshot (`mainView` retention feeds containsCurrent).
		* @param workspaces - real Workspaces in Host group order with caller-projected Session order.
		* @param rowState - registry-global pin and archive sets plus the archived filter.
		* @param statuses - unified UI status by Session.
		* @param view - local expansion arrays.
		* @returns group sections in render order.
		*/
		function deriveGroups(list, workspaces, rowState, statuses, view) {
			const archived = new Set(rowState.archivedSessionIds);
			const pinned = new Set(rowState.pinnedSessionIds);
			const expandedGroups = new Set(view.expandedGroups);
			const current = mainSessionId(list);
			const currentGroup = current === void 0 ? void 0 : owningGroupKey(workspaces, current);
			const groups = [];
			for (const g of groupByWorkspace(list, workspaces, archived, rowState.archivedFilter, view.ungroupedOrder)) {
				const expanded = expandedGroups.has(g.key);
				const members = sectionMembers(g.sessions, pinned, archived).map((session) => sessionNode(session, list, statuses, pinned, archived));
				groups.push({
					key: g.key,
					workspaceId: g.workspaceId,
					cwd: g.cwd,
					createdAt: g.createdAt,
					label: g.label,
					sessionCount: g.sessions.length,
					expanded,
					containsCurrent: g.key === currentGroup,
					sessions: expanded ? members : [],
					allSessions: members
				});
			}
			return groups;
		}
		/**
		* Select complete flat-list membership, independently of archive visibility.
		* @param list - sessions list snapshot.
		* @returns known ordinary Session ids, including archives and only the current blank.
		*/
		function sessionMemberIds(list) {
			return visibleSessionIds(list, [], "show");
		}
		/**
		* Select visible flat-list members without deriving row presentation or ordering.
		* @param list - sessions list snapshot.
		* @param archivedSessionIds - registry-global archive set.
		* @param archivedFilter - archived-row visibility choice.
		* @returns known visible Session ids in list order, including ordinary forks and only the current blank.
		*/
		function visibleSessionIds(list, archivedSessionIds, archivedFilter) {
			const archived = new Set(archivedSessionIds);
			const current = mainSessionId(list);
			return list.ids.filter((id) => {
				const s = list.byId[id];
				return s !== void 0 && sessionVisible(s, current, archived, archivedFilter);
			});
		}
		/**
		* Derive flat rows from the browser's complete ordered Session ids, with
		* pinned rows fronted ahead of the supplied order.
		* @param list - sessions list snapshot used to select the ids.
		* @param sessionIds - complete account members in the selected order, including hidden archives.
		* @param rowState - registry-global pin and archive sets plus the archived filter.
		* @param statuses - unified UI status by Session.
		* @returns flat rows in sectioned order with current status indicators.
		*/
		function deriveFlat(list, sessionIds, rowState, statuses) {
			const archived = new Set(rowState.archivedSessionIds);
			const pinned = new Set(rowState.pinnedSessionIds);
			const current = mainSessionId(list);
			return sectionMembers(sessionIds.flatMap((id) => {
				const session = list.byId[id];
				return session !== void 0 && sessionVisible(session, current, archived, rowState.archivedFilter) ? [session] : [];
			}), pinned, archived).map((session) => sessionNode(session, list, statuses, pinned, archived));
		}
		/**
		* Merge immediate title/Workspace substring matches with ranked Host content
		* matches. Local rows lead newest-first, content-only rows retain backend
		* order, and duplicate sessions receive the backend snippet in place.
		* @param list - session metadata authority.
		* @param workspaces - Workspace membership and display labels.
		* @param query - caller text; surrounding whitespace is ignored.
		* @param archivedSessionIds - registry-global archive set (members match per the archived filter).
		* @param archivedFilter - archived-row visibility choice; search follows it.
		* @param statuses - unified UI status by Session.
		* @param content - ranked Host content-search page.
		* @param limit - protocol-owned maximum merged row count.
		* @returns bounded deduplicated flat rows and a refine-query hint bit.
		*/
		function deriveSearchResults(list, workspaces, query, archivedSessionIds, archivedFilter, statuses, content, limit, scopeSessionIds) {
			const q = query.trim().toLowerCase();
			if (q === "") return {
				items: [],
				hasMore: false
			};
			const archived = new Set(archivedSessionIds);
			const scope = scopeSessionIds === void 0 ? void 0 : new Set(scopeSessionIds);
			const current = mainSessionId(list);
			const workspaceBySession = /* @__PURE__ */ new Map();
			for (const workspace of workspaces) for (const sessionId of workspace.sessionIds) if (!workspaceBySession.has(sessionId)) workspaceBySession.set(sessionId, workspace.title);
			const labelOf = (summary) => workspaceBySession.get(summary.id) ?? workspaceLabel(summary.cwd);
			const contentBySession = /* @__PURE__ */ new Map();
			for (const item of content.items) if (!contentBySession.has(item.sessionId)) contentBySession.set(item.sessionId, item);
			const local = [];
			for (const id of list.ids) {
				const summary = list.byId[id];
				if (summary === void 0 || summary.blank || !sessionVisible(summary, current, archived, archivedFilter)) continue;
				if (scope !== void 0 && !scope.has(summary.id)) continue;
				if (sessionTitle(summary).toLowerCase().includes(q) || labelOf(summary).toLowerCase().includes(q)) local.push(summary);
			}
			const localById = new Map(local.map((summary) => [summary.id, summary]));
			const orderedLocal = orderByRecency(local.map((summary) => summary.id), list.byId).map((id) => localById.get(id));
			const ordered = [];
			const included = /* @__PURE__ */ new Set();
			const include = (summary) => {
				if (included.has(summary.id)) return;
				included.add(summary.id);
				ordered.push(summary);
			};
			for (const summary of orderedLocal) include(summary);
			for (const item of content.items) {
				const summary = list.byId[item.sessionId];
				if (summary !== void 0 && !summary.blank && sessionVisible(summary, current, archived, archivedFilter) && (scope === void 0 || scope.has(summary.id))) include(summary);
			}
			return {
				items: ordered.slice(0, limit).map((summary) => {
					const match = contentBySession.get(summary.id);
					const status = statuses.get(summary.id);
					const pendingInteraction = visiblePendingKind(status?.pendingInteraction?.kind);
					return {
						id: summary.id,
						title: sessionTitle(summary),
						workspace: labelOf(summary),
						running: status?.running ?? summary.running,
						runningSubagentCount: runningChildCount(list, summary.id, statuses),
						...pendingInteraction === void 0 ? {} : { pendingInteraction },
						completed: status?.completionUnread === true,
						archived: archived.has(summary.id),
						...match === void 0 ? {} : { snippet: match.snippet }
					};
				}),
				hasMore: content.hasMore || ordered.length > limit
			};
		}
		/**
		* Folder-name matches for the search's folder mode. Workspace folders are
		* global; session folders belong to one workspace. A workspace-scoped search
		* keeps the workspace's folder ancestors and that workspace's session folders,
		* so the result list describes the tree the user is currently looking at.
		*/
		function deriveFolderResults(folderState, workspaces, query, scopeWorkspaceId, limit) {
			const q = query.trim().toLowerCase();
			if (q === "" || folderState === null || folderState === void 0) return {
				items: [],
				hasMore: false
			};
			const scoped = scopeWorkspaceId === void 0 || scopeWorkspaceId === null || scopeWorkspaceId === "all" ? void 0 : scopeWorkspaceId;
			const workspaceById = new Map(workspaces.map((workspace) => [workspace.workspaceId, workspace]));
			const items = [];
			const seen = new Set();
			const add = (folder, kind, workspaceId) => {
				if (typeof folder.name !== "string" || !folder.name.toLowerCase().includes(q)) return;
				const key = `${kind}:${folder.id}`;
				if (seen.has(key)) return;
				seen.add(key);
				items.push({
					id: key,
					folderId: folder.id,
					folderKind: kind,
					title: folder.name,
					workspaceId,
					workspace: kind === "workspace" ? "" : workspaceById.get(workspaceId)?.title ?? "",
					count: kind === "workspace" ? folderWorkspaceCount(folderState, folder.id) : sessionFolderSessionCount(folderState, folder.id)
				});
			};
			const walkWorkspaceFolders = (parentId) => {
				for (const folder of folderChildren(folderState, parentId)) {
					add(folder, "workspace", void 0);
					walkWorkspaceFolders(folder.id);
				}
			};
			if (scoped === void 0) walkWorkspaceFolders(null);
			else {
				const chain = [];
				const visited = new Set();
				for (let id = folderState.placement?.workspaces?.[scoped] ?? null; id !== null && id !== void 0 && !visited.has(id);) {
					visited.add(id);
					const folder = (folderState.folders ?? []).find((candidate) => candidate.id === id);
					if (folder === void 0) break;
					chain.push(folder);
					id = folder.parentId ?? null;
				}
				for (const folder of chain.reverse()) add(folder, "workspace", void 0);
			}
			const workspaceIds = scoped === void 0 ? workspaces.map((workspace) => workspace.workspaceId) : [scoped];
			for (const workspaceId of workspaceIds) {
				const folders = (folderState.sessionFolders ?? []).filter((folder) => folder.workspaceId === workspaceId);
				const byParent = /* @__PURE__ */ new Map();
				for (const folder of folders) {
					const parentId = folder.parentId ?? null;
					if (!byParent.has(parentId)) byParent.set(parentId, []);
					byParent.get(parentId).push(folder);
				}
				for (const children of byParent.values()) children.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
				const walkSessionFolders = (parentId) => {
					for (const folder of byParent.get(parentId) ?? []) {
						add(folder, "session", workspaceId);
						walkSessionFolders(folder.id);
					}
				};
				walkSessionFolders(null);
			}
			return {
				items: items.slice(0, limit),
				hasMore: items.length > limit
			};
		}
		/** Question hits keep the Host order: one latest matching question per session. */
		function deriveQuestionResults(list, workspaces, archivedSessionIds, archivedFilter, statuses, content, limit) {
			const archived = new Set(archivedSessionIds);
			const current = mainSessionId(list);
			const workspaceBySession = /* @__PURE__ */ new Map();
			for (const workspace of workspaces) for (const sessionId of workspace.sessionIds) if (!workspaceBySession.has(sessionId)) workspaceBySession.set(sessionId, workspace.title);
			const items = [];
			for (const hit of content.items) {
				const summary = list.byId[hit.sessionId];
				if (summary === void 0 || summary.blank || !sessionVisible(summary, current, archived, archivedFilter)) continue;
				const status = statuses.get(summary.id);
				const pendingInteraction = visiblePendingKind(status?.pendingInteraction?.kind);
				items.push({
					id: summary.id,
					title: sessionTitle(summary),
					workspace: workspaceBySession.get(summary.id) ?? workspaceLabel(summary.cwd),
					question: hit.snippet,
					running: status?.running ?? summary.running,
					runningSubagentCount: runningChildCount(list, summary.id, statuses),
					...pendingInteraction === void 0 ? {} : { pendingInteraction },
					completed: status?.completionUnread === true,
					archived: archived.has(summary.id)
				});
				if (items.length >= limit) break;
			}
			return {
				items,
				hasMore: content.hasMore
			};
		}
		/** Normalize separators for comparison without interpreting POSIX backslashes as separators. */
		function folderPath(path) {
			return (/^[A-Za-z]:[/\\]/.test(path) || path.startsWith("\\\\") ? path.replaceAll("\\", "/") : path).replace(/\/+$/, "");
		}
		/**
		* Find the nearest registered ancestor, excluding the Workspace directory itself.
		* Paths use Host spelling; matching is case-sensitive, like Workspace identity.
		* @param path - Workspace directory.
		* @param parents - registered Workspace directory paths.
		* @returns the owning parent path, or undefined when no parent contains the Workspace.
		*/
		function owningParentFolder(path, parents) {
			const child = folderPath(path);
			let owner;
			let length = -1;
			for (const parent of parents) {
				const root = folderPath(parent);
				if (root.length > length && child !== root && child.startsWith(`${root}/`)) {
					owner = parent;
					length = root.length;
				}
			}
			return owner;
		}
		//#endregion
		//#region lib/types/client/stores.js
		/**
		* The workspace browser's viewing store: the session-list grouping mode,
		* persisted across reloads. Module level exports the factory only (a
		* module-level handle would pin the store identity across plugin reloads);
		* register() receives the factory and the browser derives its PropsStore
		* share from the return type.
		*/
		/** Browser-local order account for the hierarchy-free flat Session list. */
		const FLAT_SESSION_ORDER_KEY = "__flat_session_order__";
		/** Copy read-only projections into the persisted mutable store representation. */
		function copySessionOrders(orders) {
			return Object.fromEntries(Object.entries(orders).map(([key, order]) => [key, [...order]]));
		}
		/**
		* Create the workspace browser viewing store handle.
		* @returns the store handle (spec + type + identity + factory in one).
		*/
		function createWorkspaceViewStore() {
			return (0, _deepseek_ai_dsh_client_store.defineStore)({
				init: () => ({
					groupBy: "workspace",
					orderBy: "updated",
					groupExpansion: {},
					sessionOrderByAccount: {},
					archivedFilter: "default"
				}),
				persist: "dsh.folderTree.view.v1",
				actions: {
					setGroupBy: (d, mode) => {
						d.groupBy = mode;
					},
					setOrderBy: (d, mode, initialOrders) => {
						if (mode === d.orderBy) return;
						d.sessionOrderByAccount = mode === "manual" ? copySessionOrders(initialOrders) : {};
						d.orderBy = mode;
					},
					setGroupExpanded: (d, key, expanded) => {
						d.groupExpansion[key] = expanded;
					},
					retainAccountKeys: (d, workspaceKeys) => {
						const retained = new Set(workspaceKeys);
						d.groupExpansion = Object.fromEntries(Object.entries(d.groupExpansion).filter(([key]) => retained.has(key)));
						d.sessionOrderByAccount = Object.fromEntries(Object.entries(d.sessionOrderByAccount).filter(([key]) => retained.has(key)));
						delete d.sessionUpdatedAtByAccount;
					},
					syncSessionOrders: (d, orders) => {
						if (d.orderBy !== "manual") return;
						Object.assign(d.sessionOrderByAccount, copySessionOrders(orders));
					},
					setSessionOrder: (d, accountKey, order, initialOrders) => {
						if (d.orderBy === "updated") d.sessionOrderByAccount = copySessionOrders(initialOrders);
						else Object.assign(d.sessionOrderByAccount, copySessionOrders(initialOrders));
						d.orderBy = "manual";
						d.sessionOrderByAccount[accountKey] = [...order];
					},
					pinSessionOrder: (d, sessionId, accountKeys, source) => {
						const selected = new Set(accountKeys);
						d.sessionOrderByAccount = Object.fromEntries(Object.entries(source.members).map(([key, members]) => {
							const order = reconcileManualOrder(members, d.sessionOrderByAccount[key], source.summaries, source.rowState);
							return [key, selected.has(key) ? [sessionId, ...order.filter((id) => id !== sessionId)] : order];
						}));
					},
					setArchivedFilter: (d, filter) => {
						d.archivedFilter = filter;
					}
				}
			});
		}
		//#endregion
		//#region lib/types/client/pin-order.js
		/**
		* Every account's complete membership: each Workspace, Ungrouped, and the flat list.
		* @param workspaces - current Host Workspaces.
		* @param list - current Session list snapshot.
		* @param rowState - registry-global pin and archive sets.
		* @returns the order source for one pin write.
		*/
		function pinOrderSource(workspaces, list, rowState) {
			const accounted = new Set(workspaces.flatMap((workspace) => workspace.sessionIds));
			return {
				members: Object.fromEntries([
					...workspaces.map((workspace) => [workspace.workspaceId, workspace.sessionIds]),
					["", list.ids.filter((id) => list.byId[id] !== void 0 && !accounted.has(id))],
					[FLAT_SESSION_ORDER_KEY, sessionMemberIds(list)]
				]),
				summaries: list.byId,
				rowState
			};
		}
		/**
		* The accounts a pinned Session leads: its group (or Ungrouped) and the flat list.
		* @param workspaces - current Host Workspaces.
		* @param sessionId - the Session being pinned.
		* @returns the account keys `pinSessionOrder` fronts.
		*/
		function pinOrderAccounts(workspaces, sessionId) {
			return [owningGroupKey(workspaces, sessionId), FLAT_SESSION_ORDER_KEY];
		}
		//#endregion
		//#region lib/types/client/navigation.js
		/** Workspace archive and directory UI capability. */
		/** Structured directory failure exposed to directory UI consumers. */
		var DirectoryBrowseError = class extends Error {
			rpcError;
			name = "DirectoryBrowseError";
			/** @param rpcError - Host directory business failure. */
			constructor(rpcError) {
				super(`directory browse failed: ${rpcError.code}: ${rpcError.message}`);
				this.rpcError = rpcError;
			}
		};
		/** Implements Workspace archive and directory UI operations. */
		var UiWorkspaceService = class extends _deepseek_ai_cordis.Service {
			directoryPicker;
			workspaces;
			sessions;
			view;
			notify;
			/** The latest in-flight connection per Workspace; a request joins it only when both name the same preset. */
			connecting = /* @__PURE__ */ new Map();
			lifetime = new AbortController();
			selection = (0, _deepseek_ai_dsh_client_store.createSnapshotStore)({}, { persist: { name: "dsh.sessions.current" } });
			mainReference;
			/**
			* @param ctx - Client root Context.
			* @param directoryPicker - the directory-picking Remote namespace.
			* @param workspaces - pure Workspace Controller.
			* @param sessions - pure Session Controller.
			* @param view - the browser's viewing-store write set (one instance shared with its registration).
			* @param notify - show one notice through the Workspace notice channel.
			*/
			constructor(ctx, directoryPicker, workspaces, sessions, view, notify) {
				// The shipped ui-workspace apply already provides "uiWorkspace"; a second provide
				// throws `service "uiWorkspace" has been registered`. Keep our own instance under a
				// private name so callers of the public service still reach the shipped one.
				super(ctx, "folderTreeUiWorkspace");
				this.directoryPicker = directoryPicker;
				this.workspaces = workspaces;
				this.sessions = sessions;
				this.view = view;
				this.notify = notify;
				ctx.effect(() => {
					const stop = this.watchNavigation();
					return () => {
						stop();
						this.lifetime.abort();
						const reference = this.mainReference;
						this.mainReference = void 0;
						reference?.release();
					};
				}, "ui-workspace: Workspace navigation policy");
			}
			connectWorkspace(workspaceId, options = {}) {
				return this.connectBlank(workspaceId, options);
			}
			/**
			* @param reuse - preset for the reused or created blank.
			*/
			async connectBlank(workspaceId, reuse) {
				const workspace = this.workspaces.list.getSnapshot().items.find((item) => item.workspaceId === workspaceId);
				if (workspace === void 0) throw new Error(`uiWorkspace.connectWorkspace: unknown workspace ${workspaceId}`);
				const inflight = this.connecting.get(workspaceId);
				if (inflight !== void 0 && inflight.agentPreset === reuse.agentPreset) return inflight.attempt;
				const attempt = this.createInWorkspace(workspace, reuse).finally(() => {
					if (this.connecting.get(workspaceId)?.attempt === attempt) this.connecting.delete(workspaceId);
				});
				this.connecting.set(workspaceId, {
					agentPreset: reuse.agentPreset,
					attempt
				});
				return attempt;
			}
			/** Name the first reusable member blank; a requested preset also skips blanks listing another preset. */
			createInWorkspace(workspace, options) {
				const archived = this.workspaces.list.getSnapshot().archivedSessionIds;
				const sessions = this.sessions.list.getSnapshot();
				const blank = sessions.ids.find((id) => {
					const summary = sessions.byId[id];
					const listed = summary?.projectionValues?.agentPreset;
					return summary !== void 0 && summary.blank && summary.cwd === workspace.path && workspace.sessionIds.includes(id) && !archived.includes(id) && (options.agentPreset === void 0 || typeof listed !== "string" || listed === options.agentPreset);
				});
				return this.createNamed({
					workspaceId: workspace.workspaceId,
					...blank === void 0 ? {} : { sessionId: blank },
					...options.agentPreset === void 0 ? {} : { agentPreset: options.agentPreset }
				});
			}
			/**
			* Create through the Host. A named blank the Host declined may still read as
			* blank from stale cached list metadata, which hides it from the Session tree;
			* its projections are reloaded so the row reflects its log.
			*/
			async createNamed(request) {
				const sessionId = await this.sessions.create(request);
				const named = request.sessionId;
				if (named !== void 0 && named !== sessionId) this.sessions.refreshProjections(named).catch((reason) => {
					console.warn("declined blank Session projection reload failed:", reason);
				});
				return sessionId;
			}
			/**
			* Reopen a saved blank Session under the preset its log recorded, or under
			* the Host default once that preset no longer activates. Listed values are
			* cached hints that can lag the log after an unclean Host exit, so the
			* Session's projections are reloaded before the preset is read; a Session
			* that still awaits a format migration reloads only those cached hints.
			*/
			async restoreBlank(workspaceId, sessionId) {
				await this.sessions.refreshProjections(sessionId);
				const recorded = this.sessions.list.getSnapshot().byId[sessionId]?.projectionValues?.agentPreset;
				const request = {
					workspaceId,
					sessionId
				};
				if (typeof recorded !== "string") return this.createNamed(request);
				try {
					return await this.createNamed({
						...request,
						agentPreset: recorded
					});
				} catch (error) {
					const code = sessionCreateErrorOf(error)?.rpcError.code;
					if (code !== "agent-preset/not-found" && code !== "agent-preset/invalid") throw error;
					return this.createNamed(request);
				}
			}
			openSession(target) {
				this.replaceMain(target, this.lifetime.signal, "reveal");
			}
			openWorkspace(workspaceId, beforeOpen, options = {}) {
				return this.openWorkspaceSession(workspaceId, beforeOpen, options);
			}
			async openWorkspaceSession(workspaceId, beforeOpen, reuse) {
				const navigation = AbortSignal.any([this.ctx.layout.beginNavigation(), this.lifetime.signal]);
				let sessionId;
				try {
					sessionId = await this.connectBlank(workspaceId, reuse);
				} catch (error) {
					if (!navigation.aborted) this.notify({
						kind: "createFailed",
						message: creationFailureMessage(error)
					});
					throw error;
				}
				if (navigation.aborted) return;
				this.replaceMain(sessionId, navigation, "reveal", beforeOpen);
			}
			async forkSession(sessionId, onCreated, options) {
				return this.sessions.fork({
					sessionId,
					increaseTitle: true,
					...onCreated === void 0 ? {} : { onCreated },
					...options?.allowMigration === void 0 ? {} : { allowMigration: options.allowMigration }
				});
			}
			startSession(workspaceId, options) {
				const { agentPreset, ...draft } = options ?? {};
				const draftOptions = options === void 0 ? void 0 : draft;
				const initializeDraft = draftOptions !== void 0 && (draftOptions.prompt !== void 0 || (draftOptions.whenDraftExists ?? (draftOptions.clearPreviousDraft === true ? "replace" : "keep")) === "replace");
				const workspace = this.workspaces.list.getSnapshot();
				const sessions = this.sessions.list.getSnapshot();
				const current = this.mainReference?.sessionId;
				const currentWorkspaceId = current === void 0 ? void 0 : workspace.items.find((item) => item.sessionIds.includes(current))?.workspaceId;
				const recent = workspace.phase === "ready" && sessions.phase === "ready" ? recentWorkspace(workspace.items, sessions.byId) : void 0;
				const target = workspaceId ?? currentWorkspaceId ?? recent;
				if (target === void 0) {
					if (initializeDraft) {
						this.notify({
							kind: "createFailed",
							message: this.ctx.locale.bind("workspace")("draft.workspaceRequired")
						});
						return;
					}
					this.clearMain();
					return;
				}
				this.openWorkspace(target, initializeDraft ? (id) => {
					const binding = this.sessions.binding(id);
					if (binding === void 0) this.draftPreparationFailed();
					this.prepareDraft(binding, draftOptions);
				} : void 0, agentPreset === void 0 ? {} : { agentPreset }).catch((reason) => {
					console.warn("new session failed:", reason);
				});
			}
			prepareDraft(binding, options) {
				const conversation = this.ctx.get("conversation");
				if (conversation === void 0) this.draftPreparationFailed();
				if (conversation.input.requestDraftInitialization(binding, options) === "blocked") this.draftPreparationFailed();
			}
			draftPreparationFailed() {
				const message = this.ctx.locale.bind("workspace")("draft.initializationFailed");
				this.notify({
					kind: "createFailed",
					message
				});
				throw new Error(message);
			}
			async archiveSession(sessionId, options = {}) {
				await this.workspaces.archiveSession(sessionId, options);
				if (this.mainReference?.sessionId === sessionId) this.clearMain();
			}
			async unarchiveSession(sessionId) {
				await this.workspaces.unarchiveSession(sessionId);
			}
			async pinSession(sessionId) {
				await this.workspaces.pinSession(sessionId);
				const { items, pinnedSessionIds, archivedSessionIds } = this.workspaces.list.getSnapshot();
				this.view.pinSessionOrder(sessionId, pinOrderAccounts(items, sessionId), pinOrderSource(items, this.sessions.list.getSnapshot(), {
					pinnedSessionIds,
					archivedSessionIds
				}));
			}
			async unpinSession(sessionId) {
				await this.workspaces.unpinSession(sessionId);
			}
			async pickDirectory() {
				const result = await this.directoryPicker.pick();
				if (!result.ok) throw new Error(`directory picker failed: ${result.error.message}`);
				return result.value;
			}
			async listDirectory(path, signal) {
				const result = await this.directoryPicker.list(path, signal);
				if (!result.ok) throw new DirectoryBrowseError(result.error);
				return result.value;
			}
			async createDirectory(path, name) {
				const result = await this.directoryPicker.createDirectory(path, name);
				if (!result.ok) throw new DirectoryBrowseError(result.error);
				return result.value;
			}
			watchNavigation() {
				let initial = "waiting";
				const reconcile = () => {
					if (this.lifetime.signal.aborted) return;
					if (this.clearArchivedCurrent()) return;
					if (initial !== "waiting") return;
					const workspace = this.workspaces.list.getSnapshot();
					const sessions = this.sessions.list.getSnapshot();
					if (workspace.phase !== "ready" || sessions.phase !== "ready") return;
					if (this.mainReference !== void 0) {
						initial = "done";
						return;
					}
					initial = "connecting";
					this.restoreSelection(workspace, sessions).then(() => {
						initial = "done";
					}, (reason) => {
						if (this.lifetime.signal.aborted) return;
						initial = "waiting";
						console.warn("initial Session restoration failed:", reason);
					});
				};
				const disposeWorkspaces = this.workspaces.list.subscribe(reconcile);
				const disposeSessions = this.sessions.list.subscribe(reconcile);
				reconcile();
				return () => {
					this.lifetime.abort();
					disposeSessions();
					disposeWorkspaces();
				};
			}
			async restoreSelection(workspaces, sessions) {
				const saved = this.selection.getSnapshot();
				if (saved.subagentAddress !== void 0) {
					this.replaceMain(saved.subagentAddress, this.lifetime.signal, "preserve");
					return;
				}
				const summary = saved.sessionId === void 0 ? void 0 : sessions.byId[saved.sessionId];
				const workspace = summary === void 0 ? void 0 : workspaces.items.find((item) => item.sessionIds.includes(summary.id));
				if (summary !== void 0 && (!summary.blank || workspace === void 0)) {
					this.replaceMain(summary.id, this.lifetime.signal, "preserve");
					return;
				}
				const navigation = AbortSignal.any([this.ctx.layout.beginNavigation(), this.lifetime.signal]);
				let sessionId;
				if (summary !== void 0 && workspace !== void 0 && summary.cwd === workspace.path && !workspaces.archivedSessionIds.includes(summary.id)) sessionId = await this.restoreBlank(workspace.workspaceId, summary.id);
				let target = workspace?.workspaceId ?? recentWorkspace(workspaces.items, sessions.byId);
				if (target === void 0 && workspaces.items.length === 0 && sessions.ids.length === 0) {
					const prepared = await this.initializeDefaultWorkspace(navigation);
					if (navigation.aborted) return;
					target = prepared?.workspaceId;
				}
				if (sessionId === void 0 && target !== void 0) sessionId = await this.connectWorkspace(target);
				if (sessionId !== void 0 && !navigation.aborted) this.replaceMain(sessionId, navigation, "preserve");
			}
			async initializeDefaultWorkspace(signal) {
				try {
					return await this.workspaces.initializeDefault(signal);
				} catch (_error) {
					if (!signal.aborted) this.notify({ kind: "defaultWorkspaceFailed" });
					return;
				}
			}
			/** @returns true when an archived current selection was cleared. */
			clearArchivedCurrent() {
				const current = this.mainReference?.sessionId;
				if (current === void 0 || !this.workspaces.list.getSnapshot().archivedSessionIds.includes(current)) return false;
				this.clearMain();
				return true;
			}
			clearMain() {
				const previous = this.mainReference;
				this.mainReference = void 0;
				this.selection.set({});
				previous?.release();
				this.ctx.layout.selectPanel(null);
			}
			replaceMain(target, signal, panel, beforeOpen) {
				signal.throwIfAborted();
				const reference = this.sessions.retain(target, { source: "mainView" });
				try {
					signal.throwIfAborted();
					beforeOpen?.(reference.sessionId);
					if (signal.aborted) {
						reference.release();
						return;
					}
					const subagentAddress = typeof target === "string" ? this.sessions.subagentAddress(reference.sessionId) : target;
					this.selection.set({
						sessionId: reference.sessionId,
						...subagentAddress === void 0 ? {} : { subagentAddress }
					});
				} catch (error) {
					reference.release();
					throw error;
				}
				const previous = this.mainReference;
				this.mainReference = reference;
				previous?.release();
				if (panel === "reveal") this.ctx.layout.selectPanel(null);
			}
		};
		/**
		* `error` as the Session Controller's creation failure, or undefined when it
		* is not one. Client plugin bundles do not share error-class identity, so the
		* name decides.
		*/
		function sessionCreateErrorOf(error) {
			return error instanceof Error && error.name === "SessionCreateError" ? error : void 0;
		}
		/**
		* The words a failed Session creation is reported in: a Host refusal keeps its
		* stable code and message; any other failure keeps its own message.
		*/
		function creationFailureMessage(error) {
			const refused = sessionCreateErrorOf(error);
			if (refused !== void 0) return `${refused.rpcError.code}: ${refused.rpcError.message}`;
			return error instanceof Error ? error.message : String(error);
		}
		/** Stable tie-breaking follows Host Workspace order. */
		function recentWorkspace(workspaces, sessions) {
			let selected;
			let selectedTime = Number.NEGATIVE_INFINITY;
			for (const workspace of workspaces) {
				let latest = Number.NEGATIVE_INFINITY;
				for (const sessionId of workspace.sessionIds) {
					const session = sessions[sessionId];
					if (session !== void 0) latest = Math.max(latest, session.updatedAt);
				}
				if (latest === Number.NEGATIVE_INFINITY) latest = Date.parse(workspace.createdAt);
				if (selected === void 0 || latest > selectedTime) {
					selected = workspace.workspaceId;
					selectedTime = latest;
				}
			}
			return selected;
		}
		//#endregion
		//#region ../../../node_modules/.pnpm/clsx@2.1.1/node_modules/clsx/dist/clsx.mjs
		function r(e) {
			var t, f, n = "";
			if ("string" == typeof e || "number" == typeof e) n += e;
			else if ("object" == typeof e) if (Array.isArray(e)) {
				var o = e.length;
				for (t = 0; t < o; t++) e[t] && (f = r(e[t])) && (n && (n += " "), n += f);
			} else for (f in e) e[f] && (n && (n += " "), n += f);
			return n;
		}
		function clsx() {
			for (var e, t, f = 0, n = "", o = arguments.length; f < o; f++) (e = arguments[f]) && (t = r(e)) && (n && (n += " "), n += t);
			return n;
		}
		/**
		* The text one Workspace is labeled with. A Workspace still carrying the
		* automatic first-use title reads as the caller's localized default name; every
		* other title reads verbatim in every language. A title the user typed as
		* exactly {@link DEFAULT_WORKSPACE_DIRECTORY} is labeled as the default too;
		* nothing else depends on the distinction.
		* @param title - stored Workspace title.
		* @param localizedDefault - the default Workspace name in the active language.
		* @returns the title to display.
		*/
		function workspaceDisplayTitle(title, localizedDefault) {
			return title === "default-workspace" ? localizedDefault : title;
		}
		//#endregion
		//#region \0dsh-css:/Users/deepseek/dsh-ci/runner/_work/deepseek-harness/deepseek-harness/packages/client/ui-workspace/src/client/rows/Rows.module.css.mjs
		const css$3 = ".JoiKIa_projectRow,.JoiKIa_sessionRow{border-radius:var(--dsw-radius-md);padding:0 8px;cursor:pointer;user-select:none;color:var(--dsw-alias-label-primary);align-items:center;gap:6px;padding-inline-start:calc(8px + var(--dsh-workspace-indent,0px));display:flex}.JoiKIa_projectRow:hover,.JoiKIa_sessionRow:hover,.JoiKIa_sessionRow.JoiKIa_selected{background:var(--dsw-alias-interactive-bg-hover)}.JoiKIa_searchResultRow{box-sizing:border-box;border-radius:var(--dsw-radius-lg);cursor:pointer;text-align:left;width:100%;min-height:48px;color:var(--dsw-alias-label-primary);background:0 0;border:none;flex-direction:column;align-items:stretch;padding:4px 8px;display:flex}.JoiKIa_searchResultRow:hover,.JoiKIa_searchResultRow.JoiKIa_selected{background:var(--dsw-alias-interactive-bg-hover)}.JoiKIa_searchResultHeading{align-items:center;min-width:0;display:flex}.JoiKIa_searchResultTitle{text-overflow:ellipsis;white-space:nowrap;flex:0 auto;min-width:0;margin-left:4px;font-size:14px;line-height:20px;overflow:hidden}.JoiKIa_searchResultMeta{align-items:center;gap:6px;min-width:0;margin-left:20px;display:flex}.JoiKIa_searchResultWorkspace,.JoiKIa_searchResultSnippet{text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:17px;overflow:hidden}.JoiKIa_searchResultWorkspace{max-width:40%;color:var(--dsw-alias-label-tertiary);flex:none}.JoiKIa_searchResultWorkspace:only-child{max-width:100%}.JoiKIa_searchResultSnippet{min-width:0;color:var(--dsw-alias-label-secondary);flex:1}.JoiKIa_projectRow{box-sizing:border-box;align-items:center;height:34px}.JoiKIa_projectRow .JoiKIa_rowActions{height:20px}.JoiKIa_sessionRow{gap:0;height:32px}.JoiKIa_sessionRow .JoiKIa_title{margin:0 6px 0 4px}.JoiKIa_slot{width:16px;height:20px;color:var(--dsw-alias-label-tertiary);flex:none;justify-content:center;align-items:center;display:inline-flex}.JoiKIa_visuallyHidden{clip:rect(0 0 0 0);white-space:nowrap;width:1px;height:1px;position:absolute;overflow:hidden}.JoiKIa_folderActive{color:var(--dsw-alias-state-business-primary)}.JoiKIa_projectRow .JoiKIa_chevron{display:none}.JoiKIa_projectRow:hover .JoiKIa_chevron{display:inline-flex}.JoiKIa_projectRow:hover .JoiKIa_folder{display:none}.JoiKIa_arrow{transition:transform .15s var(--ds-ease-in-out)}.JoiKIa_arrowOpen{transform:rotate(90deg)}.JoiKIa_projectText{flex-direction:column;flex:1;gap:2px;min-width:0;display:flex}.JoiKIa_title{text-overflow:ellipsis;white-space:nowrap;min-width:0;font-size:14px;line-height:20px;overflow:hidden}.JoiKIa_renameInput{border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-button-elevated-fill);min-width:0;color:inherit;outline:none;padding:0 2px;font-size:14px;line-height:20px}.JoiKIa_sessionRow .JoiKIa_title{flex:1}.JoiKIa_sessionRow .JoiKIa_title[data-scrolled]{mask-image:linear-gradient(90deg,#0000,#000 12px)}.JoiKIa_sessionRow .JoiKIa_title[data-clipped]{mask-image:linear-gradient(270deg,#0000,#000 12px)}.JoiKIa_sessionRow .JoiKIa_title[data-scrolled][data-clipped]{mask-image:linear-gradient(90deg,#0000,#000 12px calc(100% - 12px),#0000)}.JoiKIa_meta{text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:20px;overflow:hidden}.JoiKIa_time{color:var(--dsw-alias-label-tertiary);flex:none;font-size:10px;line-height:16px}.JoiKIa_pinIndicator{width:16px;height:20px;color:var(--dsw-alias-label-caption);flex:none;justify-content:center;align-items:center;margin-left:6px;display:inline-flex}.JoiKIa_sessionRow.JoiKIa_archived .JoiKIa_title,.JoiKIa_searchResultRow.JoiKIa_archived .JoiKIa_searchResultTitle,.JoiKIa_searchResultRow.JoiKIa_archived .JoiKIa_searchResultWorkspace,.JoiKIa_searchResultRow.JoiKIa_archived .JoiKIa_searchResultSnippet{color:var(--dsw-alias-label-caption)}.JoiKIa_dot{flex:none}.JoiKIa_rowActions{flex:none;align-items:center;gap:15px;display:none}.JoiKIa_projectRow:hover .JoiKIa_rowActions,.JoiKIa_sessionRow:hover .JoiKIa_rowActions,.JoiKIa_searchResultRow:hover .JoiKIa_rowActions,.JoiKIa_projectRow.JoiKIa_menuOpen .JoiKIa_rowActions,.JoiKIa_sessionRow.JoiKIa_menuOpen .JoiKIa_rowActions{display:inline-flex}.JoiKIa_searchResultHeading .JoiKIa_rowActions{margin-left:auto}.JoiKIa_sessionRow:hover .JoiKIa_time,.JoiKIa_sessionRow.JoiKIa_menuOpen .JoiKIa_time,.JoiKIa_sessionRow:hover .JoiKIa_pinIndicator,.JoiKIa_sessionRow.JoiKIa_menuOpen .JoiKIa_pinIndicator{display:none}@media (hover:hover){.JoiKIa_sessionRow:hover .JoiKIa_title,.JoiKIa_sessionRow.JoiKIa_menuOpen .JoiKIa_title{text-overflow:clip}}.JoiKIa_projectRow.JoiKIa_menuOpen,.JoiKIa_sessionRow.JoiKIa_menuOpen{background:var(--dsw-alias-interactive-bg-hover)}.JoiKIa_sessionRow.JoiKIa_dropBefore,.JoiKIa_sessionRow.JoiKIa_dropAfter{position:relative}.JoiKIa_sessionRow.JoiKIa_dropBefore:before,.JoiKIa_sessionRow.JoiKIa_dropAfter:after{content:\"\";z-index:1;background:linear-gradient(55deg, transparent calc(50% - 1px), var(--dsw-alias-state-business-primary) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px)) 0 0 / 5px 7px no-repeat, linear-gradient(125deg, transparent calc(50% - 1px), var(--dsw-alias-state-business-primary) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px)) 0 5px / 5px 7px no-repeat, linear-gradient(var(--dsw-alias-state-business-primary) 0 0) 4px 5px / calc(100% - 4px) 2px no-repeat;pointer-events:none;height:12px;position:absolute;left:0;right:4px}.JoiKIa_sessionRow.JoiKIa_dropBefore:before{top:-7px}.JoiKIa_sessionRow.JoiKIa_dropAfter:after{bottom:-7px}.JoiKIa_hoverContent{flex-direction:column;gap:8px;display:flex}.JoiKIa_hoverTitle{color:#fff;overflow-wrap:break-word;font-size:14px;line-height:20px}.JoiKIa_hoverPath{color:#cfd3d6;word-break:break-all;font-size:12px;line-height:16px}.JoiKIa_hoverTime{color:#cfd3d6;font-size:12px;line-height:16px}.JoiKIa_hoverStatus{color:#adb2b8;align-items:center;gap:8px;font-size:12px;line-height:20px;display:flex}.JoiKIa_hoverArchived svg{flex-shrink:0;margin:0 -4px}.JoiKIa_iconButton{border-radius:var(--dsw-radius-xs);cursor:pointer;width:16px;height:16px;color:var(--dsw-alias-label-tertiary);background:0 0;border:none;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.JoiKIa_iconButton:hover{color:var(--dsw-alias-label-primary)}.JoiKIa_chevron{color:var(--dsw-alias-label-caption)}@media (prefers-reduced-motion:reduce){.JoiKIa_arrow{transition:none;animation:none}}";
		const tagId$3 = "dsh-folder-tree/Rows.module.css";
		syncPluginStyle(tagId$3, css$3, "@deepseek-ai/dsh-client-ui-workspace");
		var Rows_module_css_default = {
			"archived": "JoiKIa_archived",
			"arrow": "JoiKIa_arrow",
			"arrowOpen": "JoiKIa_arrowOpen",
			"chevron": "JoiKIa_chevron",
			"dot": "JoiKIa_dot",
			"dropAfter": "JoiKIa_dropAfter",
			"dropBefore": "JoiKIa_dropBefore",
			"folder": "JoiKIa_folder",
			"folderActive": "JoiKIa_folderActive",
			"hoverArchived": "JoiKIa_hoverArchived",
			"hoverContent": "JoiKIa_hoverContent",
			"hoverPath": "JoiKIa_hoverPath",
			"hoverStatus": "JoiKIa_hoverStatus",
			"hoverTime": "JoiKIa_hoverTime",
			"hoverTitle": "JoiKIa_hoverTitle",
			"iconButton": "JoiKIa_iconButton",
			"menuOpen": "JoiKIa_menuOpen",
			"meta": "JoiKIa_meta",
			"pinIndicator": "JoiKIa_pinIndicator",
			"projectRow": "JoiKIa_projectRow",
			"projectText": "JoiKIa_projectText",
			"renameInput": "JoiKIa_renameInput",
			"rowActions": "JoiKIa_rowActions",
			"searchResultHeading": "JoiKIa_searchResultHeading",
			"searchResultMeta": "JoiKIa_searchResultMeta",
			"searchResultRow": "JoiKIa_searchResultRow",
			"searchResultSnippet": "JoiKIa_searchResultSnippet",
			"searchResultTitle": "JoiKIa_searchResultTitle",
			"searchResultWorkspace": "JoiKIa_searchResultWorkspace",
			"selected": "JoiKIa_selected",
			"sessionRow": "JoiKIa_sessionRow",
			"slot": "JoiKIa_slot",
			"time": "JoiKIa_time",
			"title": "JoiKIa_title",
			"visuallyHidden": "JoiKIa_visuallyHidden"
		};
		//#endregion
		//#region lib/types/client/rows/Rows.js
		/**
		* Workspace browser tree row components (figma Cell set 14:3080): pure presentational —
		* all data and callbacks arrive via props. Hover swaps (folder->chevron,
		* time->ellipsis, action buttons) are CSS-only, and a session row's clipped
		* title marquees programmatically while the row is hovered. Workspace row
		* menus are visual-only except Rename/Delete. A Session row's "..." menu and
		* its hover buttons are the `dsh-folder-tree.session.menu.item` and
		* `dsh-folder-tree.session.row.action` lists, rendered through the
		* browser's `renderSlot` with the menu's open state as the occurrence's hook
		* context; this package's own actions are entries like any plugin's. The
		* session and workspace hover cards are suppressed while a menu is open.
		*/
		/** Row display title: blank rows show the localized New Session label. */
		function displayTitle(node, t) {
			return node.blank ? t("session.new") : node.title || t("session.untitled");
		}
		const MIN_TITLE_REVEAL_PX = 8;
		const TITLE_MARQUEE_PX_PER_MS = .03;
		/**
		* Place the title's scroll position and publish the stylesheet's fade-mask
		* hooks: `data-scrolled` while the title has left its start (left fade) and
		* `data-clipped` while text remains beyond the right edge (right fade).
		* @param title - the row's clipping title element.
		* @param left - scroll offset in CSS pixels.
		* @param range - the title's maximum scroll offset in CSS pixels.
		*/
		function placeTitle(title, left, range) {
			if (typeof title.scrollTo === "function") title.scrollTo({
				left,
				behavior: "instant"
			});
			else title.scrollLeft = left;
			if (left > 0) title.dataset.scrolled = "";
			else delete title.dataset.scrolled;
			if (left < range) title.dataset.clipped = "";
			else delete title.dataset.clipped;
		}
		/**
		* Return the title to its resting state: scrolled to the start with both fade
		* masks off, so the resting ellipsis renders at full strength.
		* @param title - the row's clipping title element.
		*/
		function restTitle(title) {
			if (typeof title.scrollTo === "function") title.scrollTo({
				left: 0,
				behavior: "instant"
			});
			else title.scrollLeft = 0;
			delete title.dataset.scrolled;
			delete title.dataset.clipped;
		}
		/**
		* Marquee a title wider than its one-line cell while its row is hovered: the
		* title clips its own text, so entering crawls it at a constant speed until the
		* far edge (a fork's incremented title, for example) is in view, then rests
		* there under the pointer. Overflow of at most {@link MIN_TITLE_REVEAL_PX}
		* stays put — a barely-clipped title moving a few pixels reads as jitter, not a
		* reveal. Leaving returns the title to the start in one step, because the
		* resting ellipsis and the narrowed cell would otherwise meet the text while it
		* travelled back. Reduced motion jumps to the far edge instead of crawling.
		* @param title - ref to the row's clipping title element.
		* @returns stable pointer enter/leave handlers for the row.
		*/
		function useTitleMarquee(title) {
			const frame = (0, react.useRef)(0);
			(0, react.useEffect)(() => () => {
				cancelAnimationFrame(frame.current);
			}, []);
			return (0, react.useMemo)(() => ({
				enter: () => {
					/* v8 ignore next -- defensive: the title span renders unconditionally. */
					if (title.current === null) return;
					const element = title.current;
					const range = element.scrollWidth - element.clientWidth;
					if (range <= MIN_TITLE_REVEAL_PX) return;
					if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
						placeTitle(element, range, range);
						return;
					}
					cancelAnimationFrame(frame.current);
					let previous;
					let position = 0;
					const step = (now) => {
						position += previous === void 0 ? 0 : (now - previous) * TITLE_MARQUEE_PX_PER_MS;
						previous = now;
						placeTitle(element, Math.min(position, range), range);
						if (position < range) frame.current = requestAnimationFrame(step);
					};
					frame.current = requestAnimationFrame(step);
				},
				leave: () => {
					cancelAnimationFrame(frame.current);
					/* v8 ignore next -- defensive: the title span renders unconditionally. */
					if (title.current === null) return;
					restTitle(title.current);
				}
			}), [title]);
		}
		/** Localized compact relative time ("刚刚"/"5分钟" in zh, "now"/"5min" in en). */
		function timeLabel(updatedAt, now, t) {
			const { unit, n } = (0, _deepseek_ai_dsh_client_ui_primitives.relativeTime)(updatedAt, now);
			return unit === "now" ? t("time.now") : t(`time.${unit}`, { n });
		}
		/** Hover-card variant: distances wrap in the ago template; the now bucket stays bare (no "now ago"). */
		function hoverTimeLabel(updatedAt, now, t) {
			const { unit, n } = (0, _deepseek_ai_dsh_client_ui_primitives.relativeTime)(updatedAt, now);
			return unit === "now" ? t("time.now") : t("time.ago", { t: t(`time.${unit}`, { n }) });
		}
		/**
		* Absolute creation time through the dictionary's date template (the message
		* clock pattern): `toLocaleString` would follow the browser language, not the
		* app locale, and produce mixed-language text after a switch.
		*/
		function createdLabel(createdAt, t) {
			const d = new Date(createdAt);
			const pad2 = (v) => String(v).padStart(2, "0");
			return t("hover.created", { time: `${t("date.ymd", {
				y: d.getFullYear(),
				m: d.getMonth() + 1,
				d: d.getDate()
			})} ${pad2(d.getHours())}:${pad2(d.getMinutes())}` });
		}
		/** Hover-card body: workspace title, display directory path, absolute creation time. */
		function WorkspaceHoverContent({ label, cwd, createdAt, t }) {
			return (0, react_jsx_runtime.jsxs)("div", {
				className: Rows_module_css_default.hoverContent,
				children: [
					(0, react_jsx_runtime.jsx)("div", {
						className: Rows_module_css_default.hoverTitle,
						children: label
					}),
					(0, react_jsx_runtime.jsx)("div", {
						className: Rows_module_css_default.hoverPath,
						children: cwd
					}),
					(0, react_jsx_runtime.jsx)("div", {
						className: Rows_module_css_default.hoverTime,
						children: createdLabel(createdAt, t)
					})
				]
			});
		}
		/** Pointer-position half of a row (insert line above or below). */
		function rowHalf(e) {
			const rect = e.currentTarget.getBoundingClientRect();
			return e.clientY < rect.top + rect.height / 2 ? "before" : "after";
		}
		/** Crossing into a child of the same row is not a real dragleave. */
		function leavesRow(e) {
			const next = e.relatedTarget;
			return next instanceof Node && e.currentTarget.contains(next);
		}
		/**
		* Project (workspace) header row: folder + title;
		* hover reveals the chevron and create button, and dwelling on a real
		* Workspace shows its hover card (the ungrouped bucket has none).
		* `containsCurrent` arrives on the node (derivation fact, no renderer scan).
		* @param props.group - derived group node.
		* @param props.containsCurrentDescendant - highlight an ancestor even when its subtree is collapsed.
		* @param props.onToggle - expand/collapse the group.
		* @param props.onCreate - start a frontend Session inside this Workspace.
		* @param props.drag - optional workspace-row drag wiring.
		* @param props.home - host account home for POSIX hover-path abbreviation.
		* @param props.t - the browser root's locale seat.
		* @returns the row element.
		*/
		function ProjectRowItem({ group, containsCurrentDescendant = false, onToggle, onCreate, actions, drag, sessionDrop, onCreateSessionFolder, onRemoveFolder, onColor, color = null, runningSessions = 0, completedSessions = 0, home, newShortcut, t }) {
			const row = group;
			const label = row.workspaceId === void 0 ? t("group.ungrouped") : row.label;
			const active = containsCurrentDescendant || group.expanded && group.containsCurrent;
			const busy = runningSessions > 0;
			const done = !busy && completedSessions > 0;
			const [menuOpen, setMenuOpen] = (0, react.useState)(false);
			const [colorOpen, setColorOpen] = (0, react.useState)(false);
			const [colorAnchor, setColorAnchor] = (0, react.useState)(null);
			const workspaceRowRef = (0, react.useRef)(null);
			const openColorPicker = () => {
				const rect = workspaceRowRef.current?.getBoundingClientRect();
				setColorAnchor(rect ?? null);
				setColorOpen(rect !== undefined && rect !== null);
			};
			const workspaceMenuItems = [{
				id: "rename",
				label: t("rename"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconEditOutlineRegular, {})
			}, ...onCreateSessionFolder === void 0 ? [] : [{
				id: "newSessionFolder",
				label: t("folder.newSessionFolder"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconPlusOutlineRegular, {})
			}], ...onRemoveFolder === void 0 ? [] : [{
				id: "removeFromFolder",
				label: t("folder.removeWorkspace"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, {})
			}], ...onColor === void 0 ? [] : [{
				id: "color",
				label: t("folder.color"),
				icon: (0, react_jsx_runtime.jsx)("span", {
					className: color === null ? "dft_colorSwatchNone" : "dft_colorSwatchDot",
					style: color === null ? void 0 : { "--dft-dot": color }
				})
			}], {
				id: "delete",
				label: t("delete.workspace"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconTrashOutlineRegular, {}),
				danger: true
			}];
			const ownRow = (0, react_jsx_runtime.jsxs)("div", {
				className: clsx(Rows_module_css_default.projectRow, color !== null && "dft_coloredRow", (colorOpen || menuOpen) && "dft_rowLifted", menuOpen && Rows_module_css_default.menuOpen, sessionDrop?.active && "dft_folderDropActive", drag?.active === true && "dft_workspaceDragging"),
				ref: workspaceRowRef,
				style: color === null ? void 0 : { "--dft-row": color },
				"data-row-key": `workspace:${group.key}`,
				role: "treeitem",
				"aria-expanded": row.expanded,
				onClick: onToggle,
				draggable: drag !== void 0,
				onDragStart: drag === void 0 ? void 0 : (e) => {
					e.dataTransfer.effectAllowed = "move";
					e.dataTransfer.setData("text/plain", row.key);
					drag.start();
				},
				onDragEnd: drag?.end,
				onDragOver: sessionDrop?.onDragOver,
				onDragLeave: sessionDrop?.onDragLeave,
				onDrop: sessionDrop?.onDrop,
				children: [
					(0, react_jsx_runtime.jsx)("span", {
						className: clsx(Rows_module_css_default.slot, Rows_module_css_default.folder, active && Rows_module_css_default.folderActive, done && "dft_doneBadge"),
						"aria-label": busy ? t("workspace.running", { n: runningSessions }) : done ? t("workspace.completed", { n: completedSessions }) : void 0,
						title: busy ? t("workspace.running", { n: runningSessions }) : done ? t("workspace.completed", { n: completedSessions }) : void 0,
						"data-dft-busy": busy ? "" : void 0,
						"data-dft-done": done ? "" : void 0,
						children: busy ? (0, react_jsx_runtime.jsx)(BusySpinner, {}) : row.expanded ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderOpenRegular, {}) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, {})
					}),
					(0, react_jsx_runtime.jsx)("span", {
						className: clsx(Rows_module_css_default.slot, Rows_module_css_default.chevron),
						children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconTriangleRightFillRegular, { className: clsx(Rows_module_css_default.arrow, row.expanded && Rows_module_css_default.arrowOpen) })
					}),
					(0, react_jsx_runtime.jsx)("span", {
						className: Rows_module_css_default.projectText,
						children: (0, react_jsx_runtime.jsx)("span", {
							className: Rows_module_css_default.title,
							children: label
						})
					}),
					(0, react_jsx_runtime.jsxs)("span", {
						className: Rows_module_css_default.rowActions,
						children: [actions !== void 0 && (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
							open: menuOpen,
							onClose: () => {
								setMenuOpen(false);
							},
							items: workspaceMenuItems,
							onSelect: (id) => {
								setMenuOpen(false);
								/* v8 ignore next -- Menu can emit only the rename and delete rows supplied above. */
								if (id !== "rename" && id !== "delete" && id !== "newSessionFolder" && id !== "removeFromFolder" && id !== "color") return;
								if (id === "color") {
									openColorPicker();
									return;
								}
								if (id === "rename") actions.rename();
								else if (id === "newSessionFolder") onCreateSessionFolder?.();
								else if (id === "removeFromFolder") onRemoveFolder?.();
								else actions.delete();
							},
							portal: true,
							closeOnPointerLeave: true,
							anchor: (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: Rows_module_css_default.iconButton,
								"aria-label": t("actions.workspace.aria", { name: label }),
								onClick: (e) => {
									e.stopPropagation();
									setMenuOpen((v) => !v);
								},
								children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconEllipsisOutlineRegular, {})
							})
						}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
							label: t("actions.newSession"),
							shortcutKeys: newShortcut?.keys,
							side: "bottom",
							align: "end",
							delayMs: 500,
							portal: true,
							children: (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: Rows_module_css_default.iconButton,
								"aria-keyshortcuts": newShortcut?.aria,
								"aria-label": t("actions.newSession.aria", { name: label }),
								onClick: (e) => {
									e.stopPropagation();
									onCreate();
								},
								children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconNewChatOutlineRegular, {})
							})
						})]
					}),
					colorOpen && colorAnchor !== null ? (0, react_jsx_runtime.jsx)(FolderColorPicker, {
						anchor: colorAnchor,
						value: color,
						onPick: (next, close) => {
							if (close === true) setColorOpen(false);
							onColor?.(next);
						},
						onClose: () => {
							setColorOpen(false);
						},
						t
					}) : null
				]
			});
			if (row.createdAt === void 0) return ownRow;
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.HoverCard, {
				anchor: ownRow,
				content: (0, react_jsx_runtime.jsx)(WorkspaceHoverContent, {
					label: row.label,
					cwd: row.cwd === void 0 ? void 0 : abbreviateHomePath(row.cwd, home),
					createdAt: row.createdAt,
					t
				}),
				openDelayMs: 800,
				grouped: true,
				disabled: menuOpen,
				copyText: row.cwd,
				copyLabel: t("copy"),
				copiedLabel: t("hover.copied")
			});
		}
		/* v8 ignore next 3 -- closed-union backstop; only reached if the status is forged */
		function assertNever(value) {
			throw new Error(`unknown pending interaction: ${String(value)}`);
		}
		/**
		* Session status presentation; pending interaction is primary and live activity
		* outranks completion reminders.
		*/
		function sessionStatuses(node, t) {
			const subagents = node.runningSubagentCount === 0 ? void 0 : {
				state: "ongoing",
				label: t(node.runningSubagentCount === 1 ? "status.subagentsRunning.one" : "status.subagentsRunning.other", { n: node.runningSubagentCount })
			};
			let pending;
			switch (node.pendingInteraction) {
				case "approval":
					pending = {
						state: "warning",
						label: t("status.waitingApproval"),
						trailingLabel: t("status.compact.approval")
					};
					break;
				case "plan-review":
					pending = {
						state: "warning",
						label: t("status.planReview"),
						trailingLabel: t("status.compact.planReview")
					};
					break;
				case "question":
					pending = {
						state: "warning",
						label: t("status.waitingAnswer"),
						trailingLabel: t("status.compact.answer")
					};
					break;
				case void 0: break;
				/* v8 ignore next -- closed PendingInteractionStatus union */
				default: return assertNever(node.pendingInteraction);
			}
			if (pending !== void 0) return subagents === void 0 ? [pending] : [pending, subagents];
			if (node.running) {
				const primary = {
					state: "ongoing",
					label: t("status.running")
				};
				return subagents === void 0 ? [primary] : [primary, subagents];
			}
			if (subagents !== void 0) return [subagents];
			if (node.completed) return [{
				state: "done",
				label: t("status.completed")
			}];
			return [{
				state: "idle",
				label: t("status.idle")
			}];
		}
		/** Red rotating ring standing in for a container icon while something inside is running. */
		function BusySpinner({ size = 14 }) {
			const half = size / 2;
			return (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: `0 0 ${size} ${size}`,
				fill: "none",
				"aria-hidden": "true",
				className: "dft_busySpin",
				children: [
					(0, react_jsx_runtime.jsx)("circle", {
						cx: half,
						cy: half,
						r: half - 1.2,
						stroke: "currentColor",
						strokeOpacity: 0.2,
						strokeWidth: 1.7
					}),
					(0, react_jsx_runtime.jsx)("path", {
						d: `M${half} ${half - (half - 1.2)}a${half - 1.2} ${half - 1.2} 0 1 1 -${half - 1.2} ${half - 1.2}`,
						stroke: "currentColor",
						strokeWidth: 1.7,
						strokeLinecap: "round"
					})
				]
			});
		}
		/** Primary status dot plus every status's screen-reader label, shared by the search and session rows. */
		function SessionStatusDots({ statuses }) {
			return (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: statuses[0].state }), statuses.map((status) => (0, react_jsx_runtime.jsx)("span", {
				className: Rows_module_css_default.visuallyHidden,
				children: status.label
			}, status.label))] });
		}
		/** Non-interactive pinned-row marker; the enclosing row remains the only action. */
		function PinnedIndicator({ t }) {
			const label = t("row.pinned");
			return (0, react_jsx_runtime.jsx)("span", {
				className: Rows_module_css_default.pinIndicator,
				role: "img",
				"aria-label": label,
				title: label,
				children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconPinFillRegular, { size: 14 })
			});
		}
		/**
		* Hover-card body: full title, relative time, the Session's own scheduled-task
		* section, and every relevant live status. The task section sits above the
		* status lines so they stay the card's trailing status line.
		*/
		function SessionHoverContent({ node, now, renderSlot, t }) {
			const statuses = sessionStatuses(node, t).filter((status) => !(node.archived && (status.state === "done" || status.state === "idle")));
			return (0, react_jsx_runtime.jsxs)("div", {
				className: Rows_module_css_default.hoverContent,
				children: [
					(0, react_jsx_runtime.jsx)("div", {
						className: Rows_module_css_default.hoverTitle,
						children: displayTitle(node, t)
					}),
					!node.blank && (0, react_jsx_runtime.jsx)("div", {
						className: Rows_module_css_default.hoverTime,
						children: hoverTimeLabel(node.updatedAt, now, t)
					}),
					renderSlot("dsh-folder-tree.session.row.hover", { sessionId: node.id }),
					statuses.map((status) => (0, react_jsx_runtime.jsxs)("div", {
						className: Rows_module_css_default.hoverStatus,
						children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: status.state }), (0, react_jsx_runtime.jsx)("span", { children: status.label })]
					}, status.label)),
					node.archived && (0, react_jsx_runtime.jsxs)("div", {
						className: clsx(Rows_module_css_default.hoverStatus, Rows_module_css_default.hoverArchived),
						children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconArchiveOutlineRegular, { size: 14 }), (0, react_jsx_runtime.jsx)("span", { children: t("row.archived") })]
					})
				]
			});
		}
		/**
		* One flat search result: title, Workspace context, and optional content
		* excerpt. Search navigation opens the session only; it does not address an
		* event inside the conversation. Archived rows carry a hover unarchive
		* button, because search is where the filter surfaces them for recovery.
		* @param props.result - merged local/content search row.
		* @param props.currentId - selected session id.
		* @param props.onOpen - open the selected session.
		* @param props.onUnarchive - unarchive an archived result row.
		* @param props.t - Workspace-browser translation seat.
		* @returns the result row.
		*/
		function SearchResultItem({ result, currentId, onOpen, onOpenFolder, onUnarchive, t }) {
			const folder = result.folderKind !== void 0;
			const selected = !folder && result.id === currentId;
			const statuses = folder ? [] : sessionStatuses(result, t);
			const primaryStatus = statuses[0];
			return (0, react_jsx_runtime.jsxs)("div", {
				className: clsx(Rows_module_css_default.searchResultRow, selected && Rows_module_css_default.selected, result.archived && Rows_module_css_default.archived, result.question !== void 0 && "dft_searchQuestion", folder && "dft_searchFolder"),
				role: "treeitem",
				"aria-selected": selected,
				"aria-description": result.archived ? t("toast.archivedNotOpenable") : void 0,
				onClick: () => {
					if (folder) onOpenFolder?.(result);
					else onOpen(result.id);
				},
				children: [(0, react_jsx_runtime.jsxs)("span", {
					className: Rows_module_css_default.searchResultHeading,
					children: [
						(0, react_jsx_runtime.jsx)("span", {
							className: Rows_module_css_default.slot,
							children: folder ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 16 }) : !result.archived && primaryStatus.state !== "idle" && (0, react_jsx_runtime.jsx)(SessionStatusDots, { statuses })
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: clsx(Rows_module_css_default.searchResultTitle, result.question !== void 0 && "dft_searchQuestionPrimary"),
							title: result.question ?? result.title,
							children: result.question !== void 0 ? result.question : result.title || t("session.untitled")
						}),
						result.archived && (0, react_jsx_runtime.jsx)("span", {
							className: Rows_module_css_default.rowActions,
							children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
								label: t("actions.unarchive"),
								side: "bottom",
								align: "end",
								delayMs: 500,
								portal: true,
								children: (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: Rows_module_css_default.iconButton,
									"aria-label": t("menu.unarchiveSession"),
									onClick: (e) => {
										e.stopPropagation();
										onUnarchive(result.id);
									},
									children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconUnarchiveOutlineRegular, { size: 14 })
								})
							})
						})
					]
				}), (0, react_jsx_runtime.jsxs)("span", {
					className: Rows_module_css_default.searchResultMeta,
					children: [(0, react_jsx_runtime.jsx)("span", {
						className: Rows_module_css_default.searchResultWorkspace,
						title: result.workspace || t("group.ungrouped"),
						children: result.workspace || t("group.ungrouped")
					}), result.question !== void 0 ? (0, react_jsx_runtime.jsxs)("span", {
						className: Rows_module_css_default.searchResultSnippet,
						children: ["· ", result.title || t("session.untitled")]
					}) : result.snippet !== void 0 && (0, react_jsx_runtime.jsx)("span", {
						className: Rows_module_css_default.searchResultSnippet,
						children: result.snippet
					})]
				})]
			});
		}
		/**
		* One top-level 32px session row: leading 16px cell (status dot, or the
		* leading seat while the row's primary state is idle), title, relative time or
		* compact pending label, and the row actions menu. A row that owns a state dot
		* keeps that cell and renders no seat, so an ambient automation mark never
		* appears beside the row's own state dot. An archived row keeps the cell blank:
		* neither marker renders there, and its live status stays on the hover card.
		* @param props.node - derived session node.
		* @param props.currentId - selected session id (row highlight).
		* @param props.now - epoch ms for relative-time formatting.
		* @param props.onOpen - open a session by id.
		* @param props.onRenameRequest - open the rename dialog from a title double-click (id + current title).
		* @param props.renderSlot - child-seat renderer for the row's action lists
		* (`dsh-folder-tree.session.menu.item` / `dsh-folder-tree.session.row.action`),
		* its leading decoration, and its hover-card section.
		* @param props.onReveal - scroll this row into view after search navigation, then acknowledge it.
		* @param props.drag - optional row-drag target wiring; blank rows cannot start a drag.
		* @param props.t - the browser root's locale seat.
		* @returns the session row.
		*/
		const SessionSelectionContext = (0, react.createContext)(null);
		function SessionNodeItem({ node, currentId, now, onOpen, onRenameRequest, renderSlot, onReveal, drag, style, folderDrop, color = null, compact = false, workspace = null, revealed = false, t }) {
			const selection = (0, react.useContext)(SessionSelectionContext);
			const selectionActive = selection?.active === true;
			const selectable = selectionActive && !node.blank;
			const isSelected = selectable && selection.selectedIds.has(node.id);
			const row = node;
			const title = displayTitle(node, t);
			const selected = node.id === currentId;
			const statuses = sessionStatuses(node, t);
			const primaryStatus = statuses[0];
			const showStatus = primaryStatus.state !== "idle";
			const draggable = drag !== void 0 && !row.blank && !row.archived && !selectionActive;
			const [menuOpen, setMenuOpen] = (0, react.useState)(false);
			const [flash, setFlash] = (0, react.useState)(false);
			const menuOpenState = (0, react.useMemo)(() => [menuOpen, setMenuOpen], [menuOpen]);
			const rowRef = (0, react.useRef)(null);
			const titleRef = (0, react.useRef)(null);
			const marquee = useTitleMarquee(titleRef);
			(0, react.useEffect)(() => {
				if (onReveal === void 0) return;
				rowRef.current?.scrollIntoView({ block: "nearest" });
				onReveal();
			}, [onReveal]);
			(0, react.useEffect)(() => {
				if (!revealed) return;
				setFlash(true);
			}, [revealed]);
			(0, react.useEffect)(() => {
				if (!flash) return;
				const timer = window.setTimeout(() => setFlash(false), 1.8e3);
				return () => window.clearTimeout(timer);
			}, [flash]);
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.HoverCard, {
				anchor: (0, react_jsx_runtime.jsxs)("div", {
					ref: rowRef,
					"data-row-key": `session:${node.id}`,
					className: clsx(Rows_module_css_default.sessionRow, color !== null && "dft_coloredRow", compact && "dft_quickFilterRow", workspace !== null && "dft_workspaceRow", flash && "dft_revealedRow", selected && Rows_module_css_default.selected, menuOpen && Rows_module_css_default.menuOpen, row.archived && Rows_module_css_default.archived, selectable && "dft_selectionRow", isSelected && "dft_selectionRowSelected", drag?.marker === "before" && Rows_module_css_default.dropBefore, drag?.marker === "after" && Rows_module_css_default.dropAfter, folderDrop?.marker === "before" && Rows_module_css_default.dropBefore, folderDrop?.marker === "after" && Rows_module_css_default.dropAfter),
					style: color !== null ? {
						...style,
						"--dft-row": color
					} : style,
					role: "treeitem",
					"aria-selected": selectable ? isSelected : selected,
					"aria-description": row.archived ? t("toast.archivedNotOpenable") : void 0,
					onClick: (e) => {
						if (selectionActive) {
							if (selectable) selection.toggle(node.id, e.shiftKey);
							return;
						}
						onOpen(node.id);
					},
					onPointerEnter: marquee.enter,
					onPointerLeave: marquee.leave,
					draggable,
					onDragStart: !draggable ? void 0 : (e) => {
						e.dataTransfer.effectAllowed = "move";
						e.dataTransfer.setData("text/plain", node.id);
						drag.start();
					},
					onDragEnd: !draggable ? void 0 : drag.end,
					onDragOver: folderDrop !== void 0 ? folderDrop.onDragOver : drag === void 0 ? void 0 : (e) => {
						if (!drag.active) return;
						e.preventDefault();
						e.dataTransfer.dropEffect = "move";
						drag.hover(rowHalf(e));
					},
					onDragLeave: folderDrop?.onDragLeave,
					onDrop: folderDrop !== void 0 ? folderDrop.onDrop : drag === void 0 ? void 0 : (e) => {
						if (!drag.active) return;
						e.preventDefault();
						drag.drop(rowHalf(e));
					},
					children: [
						(0, react_jsx_runtime.jsx)("span", {
							className: clsx(Rows_module_css_default.slot, workspace !== null && "dft_workspaceSlot"),
							children: selectable ? (0, react_jsx_runtime.jsx)("span", {
								className: "dft_selectionBox",
								"data-checked": isSelected ? "true" : "false",
								"aria-hidden": "true"
							}) : !row.archived && !row.blank && (showStatus ? (0, react_jsx_runtime.jsx)(SessionStatusDots, { statuses }) : renderSlot("dsh-folder-tree.session.row.leading", { sessionId: node.id }))
						}),
						(0, react_jsx_runtime.jsxs)("span", {
							className: "dft_sessionText",
							children: [(0, react_jsx_runtime.jsx)("span", {
								ref: titleRef,
								className: Rows_module_css_default.title,
								onDoubleClick: row.blank || selectionActive ? void 0 : (e) => {
									e.stopPropagation();
									onRenameRequest(node.id, row.title);
								},
								children: title
							}), workspace !== null && (0, react_jsx_runtime.jsx)("span", {
								className: "dft_sessionWorkspace",
								children: workspace
							})]
						}),
						!row.blank && (0, react_jsx_runtime.jsx)("span", {
							className: clsx(Rows_module_css_default.time, workspace !== null && "dft_workspaceTime"),
							"aria-hidden": primaryStatus.trailingLabel === void 0 ? void 0 : true,
							children: primaryStatus.trailingLabel ?? timeLabel(row.updatedAt, now, t)
						}),
						!selectionActive && row.pinned && !row.archived && (0, react_jsx_runtime.jsx)(PinnedIndicator, { t }),
						!selectionActive && !row.blank && (0, react_jsx_runtime.jsxs)("span", {
							className: Rows_module_css_default.rowActions,
							onClick: (e) => {
								e.stopPropagation();
							},
							children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
								open: menuOpen,
								onClose: () => {
									setMenuOpen(false);
								},
								portal: true,
								closeOnPointerLeave: true,
								anchor: (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: Rows_module_css_default.iconButton,
									"aria-label": t("actions.session.aria", { name: title }),
									onClick: () => {
										setMenuOpen((v) => !v);
									},
									children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconEllipsisOutlineRegular, {})
								}),
								children: renderSlot("dsh-folder-tree.session.menu.item", {
									sessionId: node.id,
									displayTitle: row.title,
									archived: row.archived
								}, { hookContext: menuOpenState })
							}), renderSlot("dsh-folder-tree.session.row.action", {
								sessionId: node.id,
								displayTitle: row.title
							})]
						})
					]
				}),
				content: (0, react_jsx_runtime.jsx)(SessionHoverContent, {
					node,
					now,
					renderSlot,
					t
				}),
				openDelayMs: 800,
				grouped: true,
				disabled: menuOpen || drag?.active === true,
				copyText: row.blank || row.title === "" ? void 0 : row.title,
				copyLabel: t("copy"),
				copiedLabel: t("hover.copied")
			});
		}
		//#endregion
		//#region \0dsh-css:/Users/deepseek/dsh-ci/runner/_work/deepseek-harness/deepseek-harness/packages/client/ui-workspace/src/client/rows/AnimatedRows.module.css.mjs
		const css$2 = ".HHxHfG_exits{contain:strict;pointer-events:none;position:absolute;inset:0;overflow:clip}";
		const tagId$2 = "dsh-folder-tree/AnimatedRows.module.css";
		syncPluginStyle(tagId$2, css$2, "@deepseek-ai/dsh-client-ui-workspace");
		var AnimatedRows_module_css_default = { "exits": "HHxHfG_exits" };
		//#endregion
		//#region lib/types/client/rows/AnimatedRows.js
		/** React-commit-driven movement and entry/exit fades for the sidebar's keyed rows. */
		const ROW_FADE_MS = 100;
		const ROW_GLIDE_MS = 200;
		function sameRows(previous, next) {
			return previous.rowKeys.length === next.rowKeys.length && previous.rowKeys.every((key, index) => key === next.rowKeys[index]);
		}
		function intersects(row, viewport) {
			return row.bottom > viewport.top && row.top < viewport.bottom && row.right > viewport.left && row.left < viewport.right;
		}
		/**
		* Animates keyed sidebar rows only when their rendered membership or order changes.
		* Motion starts after the first pointer or keyboard input inside the mounted list.
		* The parent supplies a positioned container for the inert exit overlay.
		*/
		var AnimatedRows = class extends react.Component {
			armed = false;
			list = (0, react.createRef)();
			overlay = (0, react.createRef)();
			movements = /* @__PURE__ */ new Map();
			exits = /* @__PURE__ */ new Map();
			getSnapshotBeforeUpdate(previous) {
				const list = this.list.current;
				if (!this.armed || sameRows(previous, this.props) || previous.resetKey !== this.props.resetKey || !previous.ready || !this.props.ready || list === null || typeof list.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
				const viewport = list.getBoundingClientRect();
				const positions = this.readPositions();
				const nextKeys = new Set(this.props.rowKeys);
				const removed = /* @__PURE__ */ new Map();
				for (const [key, row] of positions) {
					if (nextKeys.has(key) || !intersects(row.rect, viewport)) continue;
					const clone = row.element.cloneNode(true);
					clone.removeAttribute("data-row-key");
					clone.inert = true;
					clone.style.setProperty("--dsh-workspace-indent", getComputedStyle(row.element).getPropertyValue("--dsh-workspace-indent"));
					removed.set(key, {
						...row,
						element: clone
					});
				}
				return {
					positions,
					removed
				};
			}
			componentDidUpdate(previous, _state, snapshot) {
				if (snapshot === null) {
					if (!sameRows(previous, this.props) || previous.resetKey !== this.props.resetKey || previous.ready !== this.props.ready) this.clear();
					return;
				}
				this.cancelMovements();
				const list = this.list.current;
				const overlay = this.overlay.current;
				const viewport = list.getBoundingClientRect();
				const origin = overlay.getBoundingClientRect();
				const positions = this.readPositions();
				for (const [key, row] of positions) {
					this.removeExit(key);
					const previousRow = snapshot.positions.get(key);
					if (!intersects(row.rect, viewport) && (previousRow === void 0 || !intersects(previousRow.rect, viewport))) continue;
					if (previousRow === void 0) {
						this.move(row.element, [{ opacity: 0 }, { opacity: 1 }], ROW_FADE_MS);
						continue;
					}
					const dx = previousRow.rect.left - row.rect.left;
					const dy = previousRow.rect.top - row.rect.top;
					if (dx === 0 && dy === 0 && previousRow.opacity === 1) continue;
					this.move(row.element, [{
						transform: `translate(${String(dx)}px, ${String(dy)}px)`,
						opacity: previousRow.opacity
					}, {
						transform: "translate(0, 0)",
						opacity: 1
					}], ROW_GLIDE_MS);
				}
				for (const [key, row] of snapshot.removed) {
					const { element } = row;
					this.removeExit(key);
					Object.assign(element.style, {
						position: "absolute",
						margin: "0",
						transform: "none",
						boxSizing: "border-box",
						left: `${String(row.rect.left - origin.left)}px`,
						top: `${String(row.rect.top - origin.top)}px`,
						width: `${String(row.rect.width)}px`,
						height: `${String(row.rect.height)}px`
					});
					overlay.append(element);
					const animation = element.animate([{ opacity: row.opacity }, { opacity: 0 }], {
						duration: ROW_FADE_MS,
						easing: "ease-out",
						fill: "forwards"
					});
					this.exits.set(key, {
						element,
						animation
					});
					animation.onfinish = () => {
						this.removeExit(key);
					};
				}
			}
			componentWillUnmount() {
				this.clear();
			}
			readPositions() {
				const rows = this.list.current.querySelectorAll("[data-row-key]");
				return new Map(Array.from(rows, (element) => [element.dataset.rowKey, {
					element,
					rect: element.getBoundingClientRect(),
					opacity: this.movements.has(element) ? Number(getComputedStyle(element).opacity) : 1
				}]));
			}
			move(element, keyframes, duration) {
				const animation = element.animate(keyframes, {
					duration,
					easing: "ease-out"
				});
				this.movements.set(element, animation);
				animation.onfinish = () => {
					this.movements.delete(element);
					animation.cancel();
				};
			}
			cancelMovements() {
				for (const animation of this.movements.values()) {
					animation.onfinish = null;
					animation.cancel();
				}
				this.movements.clear();
			}
			removeExit(key) {
				const exit = this.exits.get(key);
				if (exit === void 0) return;
				exit.animation.onfinish = null;
				exit.animation.cancel();
				exit.element.remove();
				this.exits.delete(key);
			}
			clear() {
				this.cancelMovements();
				for (const key of this.exits.keys()) this.removeExit(key);
			}
			render() {
				return (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)("div", {
					ref: this.list,
					className: this.props.className,
					role: "tree",
					"aria-label": this.props.label,
					onPointerDownCapture: () => {
						this.armed = true;
					},
					onKeyDownCapture: () => {
						this.armed = true;
					},
					children: this.props.children
				}), (0, react_jsx_runtime.jsx)("div", {
					ref: this.overlay,
					className: AnimatedRows_module_css_default.exits,
					"aria-hidden": "true"
				})] });
			}
		};
		//#endregion
		//#region \0dsh-css:/Users/deepseek/dsh-ci/runner/_work/deepseek-harness/deepseek-harness/packages/client/ui-workspace/src/client/WorkspacePicker.module.css.mjs
		const css$1 = ".wp6hAG_modalAction{min-width:72px}.wp6hAG_modalError,.wp6hAG_menuStatus{margin-top:8px;font-size:12px;line-height:18px}.wp6hAG_modalError{color:var(--dsw-alias-state-error-primary)}.wp6hAG_menuStatus{color:var(--dsw-alias-label-secondary)}";
		const tagId$1 = "dsh-folder-tree/WorkspacePicker.module.css";
		syncPluginStyle(tagId$1, css$1, "@deepseek-ai/dsh-client-ui-workspace");
		var WorkspacePicker_module_css_default = {
			"menuStatus": "wp6hAG_menuStatus",
			"modalAction": "wp6hAG_modalAction",
			"modalError": "wp6hAG_modalError"
		};
		//#endregion
		//#region lib/types/client/WorkspacePicker.js
		const ADD_WORKSPACE = "::add-workspace";
		/**
		* Render the pick menu plus the adoption error dialog.
		* @param props - owner-controlled flow props.
		* @returns menu + dialog elements.
		*/
		function WorkspacePickFlow({ t, open, anchorRef, useWorkspaces, createWorkspace, useDirectoryFlow, renderDirectoryFlow, onPick, onClose, addOnly = false, onBusyChange, side = "bottom", selectedId }) {
			const workspaceSnapshot = useWorkspaces((state) => state);
			const workspaces = workspaceSnapshot.items;
			const getAnchorRect = (0, react.useCallback)(() => anchorRef?.current?.getBoundingClientRect() ?? null, [anchorRef]);
			const [errorOpen, setErrorOpen] = (0, react.useState)(false);
			const [modalError, setModalError] = (0, react.useState)(null);
			const [flowOpen, setFlowOpen] = (0, react.useState)(false);
			const [pickingFolder, setPickingFolder] = (0, react.useState)(false);
			const flowBusy = flowOpen || pickingFolder;
			(0, react.useEffect)(() => {
				onBusyChange?.(flowBusy);
			}, [flowBusy, onBusyChange]);
			const flowAvailable = useDirectoryFlow((occupied) => occupied);
			(0, react.useEffect)(() => {
				if (flowOpen && !flowAvailable) setFlowOpen(false);
			}, [flowOpen, flowAvailable]);
			const addEntries = flowAvailable ? [{
				id: ADD_WORKSPACE,
				label: t("menu.addWorkspace"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconPlusOutlineRegular, { size: 16 }),
				disabled: flowBusy
			}] : [];
			const pinAdd = !addOnly && workspaces.length > 0;
			const items = pinAdd ? workspaces.map((workspace) => ({
				id: workspace.workspaceId,
				label: workspaceDisplayTitle(workspace.title, t("workspace.defaultName")),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 16 }),
				disabled: flowBusy
			})) : addEntries;
			const menuIsEmpty = items.length === 0;
			const closeModal = () => {
				setErrorOpen(false);
				setModalError(null);
			};
			/** Adopt a picked directory; failures land in the folder-error dialog (Choose again reopens the flow). */
			const adoptDirectory = (path) => createWorkspace({ path }).then((workspace) => {
				setFlowOpen(false);
				onPick(workspace.workspaceId);
			}).catch((reason) => {
				setModalError(reason instanceof Error ? reason.message : String(reason));
				setFlowOpen(false);
				setErrorOpen(true);
			});
			const openDirectoryFlow = (0, react.useCallback)(() => {
				onClose();
				setErrorOpen(false);
				setModalError(null);
				setFlowOpen(true);
			}, [onClose]);
			const listSettled = addOnly || workspaceSnapshot.phase === "ready";
			const addIsTheOnlyEntry = !pinAdd && listSettled && addEntries.length === 1;
			(0, react.useEffect)(() => {
				if (open && addIsTheOnlyEntry && !flowBusy) openDirectoryFlow();
			}, [
				open,
				addIsTheOnlyEntry,
				flowBusy,
				openDirectoryFlow
			]);
			/** Owner side of the flow conversation: adopt keeps the flow open (busy) until the Host answers. */
			const flowOwner = {
				open: flowOpen,
				busy: pickingFolder,
				onPicked: (path) => {
					setPickingFolder(true);
					adoptDirectory(path).finally(() => {
						setPickingFolder(false);
					});
				},
				onCancel: () => {
					setFlowOpen(false);
				},
				onError: (message) => {
					setFlowOpen(false);
					setModalError(message);
					setErrorOpen(true);
				}
			};
			const handleSelect = (id) => {
				if (id === ADD_WORKSPACE) {
					openDirectoryFlow();
					return;
				}
				onPick(id);
			};
			return (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
					open: open && !addIsTheOnlyEntry && !menuIsEmpty,
					anchor: null,
					items,
					...pinAdd ? { footer: addEntries } : {},
					selectedId,
					onSelect: handleSelect,
					onClose,
					side,
					portal: true,
					getAnchorRect
				}),
				open && !addIsTheOnlyEntry && !menuIsEmpty && workspaceSnapshot.phase === "pending" && (0, react_jsx_runtime.jsx)("div", {
					className: WorkspacePicker_module_css_default.menuStatus,
					role: "status",
					children: t("picker.loading")
				}),
				renderDirectoryFlow(flowOwner),
				(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
					open: errorOpen,
					onClose: closeModal,
					closeLabel: t("close"),
					title: t("folderError.title"),
					footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "outline",
						className: WorkspacePicker_module_css_default.modalAction,
						onClick: closeModal,
						children: t("cancel")
					}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "primary",
						className: WorkspacePicker_module_css_default.modalAction,
						disabled: !flowAvailable,
						onClick: openDirectoryFlow,
						children: t("folderError.retry")
					})] }),
					children: (0, react_jsx_runtime.jsx)("div", {
						className: WorkspacePicker_module_css_default.modalError,
						role: "alert",
						children: modalError
					})
				})
			] });
		}
		/**
		* The conversation empty-state registration: adapts the owner share to the
		* core flow (all state and semantics live in the flow / the owner).
		* @param props - empty-state slot props (owner share + injected creation callback).
		* @returns the flow element.
		*/
		function WorkspacePicker({ open, anchorRef, useWorkspaces, selectedId, onPick, onClose, createWorkspace, useDirectoryFlow, renderSlot, t }) {
			return (0, react_jsx_runtime.jsx)(WorkspacePickFlow, {
				t,
				open,
				anchorRef,
				useWorkspaces,
				createWorkspace,
				useDirectoryFlow,
				renderDirectoryFlow: (owner) => renderSlot("conversation.hero.workspace.directoryFlow", owner),
				selectedId,
				onPick,
				onClose
			});
		}
		//#endregion
		//#region \0dsh-css:/Users/deepseek/dsh-ci/runner/_work/deepseek-harness/deepseek-harness/packages/client/ui-workspace/src/client/rows/WorkspaceBrowser.module.css.mjs
		const css = ".Kjh-qa_root{--dsh-session-list-edge-inset:var(--dsh-sidebar-inline-padding);--dsh-session-list-scrollbar-width:5px;--dsh-session-list-scrollbar-offset:2px;box-sizing:border-box;min-height:0;padding-right:var(--dsh-session-list-edge-inset);flex-direction:column;flex:1;display:flex}.Kjh-qa_root.Kjh-qa_rail{padding-right:0}.Kjh-qa_iconButton{border-radius:var(--dsw-radius-sm);cursor:pointer;width:28px;height:28px;color:var(--dsw-alias-label-secondary);background:0 0;border:none;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.Kjh-qa_iconButton:focus-visible,.Kjh-qa_searchButton:focus-visible,.Kjh-qa_clearButton:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-2px}.Kjh-qa_iconButton:hover{background:var(--dsw-alias-interactive-bg-hover)}.Kjh-qa_viewOptionsMenu{min-width:200px}.Kjh-qa_sectionHeader{box-sizing:border-box;border-radius:var(--dsw-radius-md);height:36px;color:var(--dsw-alias-label-tertiary);flex:none;justify-content:flex-end;align-items:center;gap:4px;margin-bottom:4px;padding-left:4px;display:flex;overflow:hidden}.Kjh-qa_root:not(.Kjh-qa_rail) .Kjh-qa_sectionHeader{margin-top:2px;margin-right:-4px}.Kjh-qa_sectionLabel{white-space:nowrap;opacity:1;visibility:visible;min-width:0;max-width:45%;transition:max-width .18s var(--ds-ease-in-out), margin-right .18s var(--ds-ease-in-out), opacity .12s var(--ds-ease-in-out), transform .18s var(--ds-ease-in-out), visibility 0s linear;flex:none;line-height:20px;overflow:hidden}.Kjh-qa_sectionLabelHidden{opacity:0;visibility:hidden;max-width:0;margin-right:-4px;transition-delay:0s,0s,0s,0s,.18s;transform:translate(-4px)}.Kjh-qa_searchSlot{box-sizing:border-box;min-width:0;max-width:28px;transition:max-width .18s var(--ds-ease-in-out), padding-left .18s var(--ds-ease-in-out);flex:1;align-items:center;margin-left:auto;padding-left:0;display:flex}.Kjh-qa_searchSlotExpanded{max-width:100%;padding-left:0}.Kjh-qa_headerActions{opacity:1;visibility:visible;max-width:60px;transition:max-width .18s var(--ds-ease-in-out), opacity .12s var(--ds-ease-in-out), transform .18s var(--ds-ease-in-out), visibility 0s linear;flex:none;align-items:center;gap:4px;display:flex;overflow:hidden}.Kjh-qa_headerActionsHidden{opacity:0;visibility:hidden;pointer-events:none;max-width:0;transition-delay:0s,0s,0s,.18s;transform:translate(4px)}.Kjh-qa_search{box-sizing:border-box;border-radius:var(--dsw-radius-sm);cursor:text;width:100%;height:28px;color:var(--dsw-alias-label-secondary);transition:width .18s var(--ds-ease-in-out), padding .18s var(--ds-ease-in-out), border-color .18s var(--ds-ease-in-out), background-color .18s var(--ds-ease-in-out);background:0 0;border:none;flex:none;align-items:center;gap:0;margin:0;padding:0;display:flex;overflow:hidden}.Kjh-qa_searchExpanded{border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);width:calc(100% + 4px);height:30px;color:var(--dsw-alias-label-caption);background:0 0;margin-inline:-2px;padding:0 4px 0 0}.Kjh-qa_searchButton{border-radius:var(--dsw-radius-sm);cursor:pointer;width:28px;height:28px;color:inherit;background:0 0;border:none;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.Kjh-qa_searchExpanded .Kjh-qa_searchButton{width:28px;height:30px}.Kjh-qa_searchButton:hover{background:var(--dsw-alias-interactive-bg-hover)}.Kjh-qa_searchExpanded .Kjh-qa_searchButton:hover{background:0 0}.Kjh-qa_searchInput{opacity:0;pointer-events:none;width:0;min-width:0;color:var(--dsw-alias-label-primary);transition:opacity .12s var(--ds-ease-in-out);background:0 0;border:none;outline:none;flex:1;font-size:13px;line-height:18px}.Kjh-qa_searchExpanded .Kjh-qa_searchInput{opacity:1;pointer-events:auto;margin-left:-2px}.Kjh-qa_searchInput::placeholder{color:var(--dsw-alias-label-tertiary)}.Kjh-qa_clearButton{border-radius:var(--dsw-radius-sm);cursor:pointer;width:24px;height:24px;color:var(--dsw-alias-label-secondary);background:0 0;border:none;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.Kjh-qa_clearButton:hover{background:var(--dsw-alias-interactive-bg-hover)}.Kjh-qa_rail .Kjh-qa_sectionHeader{justify-content:flex-start;gap:0;margin-bottom:12px;padding-left:0}.Kjh-qa_rail .Kjh-qa_headerActions{max-width:none}.Kjh-qa_rail .Kjh-qa_iconButton{border-radius:var(--dsw-radius-md);width:36px;height:36px;color:var(--dsw-alias-label-primary)}.Kjh-qa_rail .Kjh-qa_search{border-radius:var(--dsw-radius-md);background:0 0;border-color:#0000;gap:0;width:36px;height:36px;margin:0 0 12px;padding:0}.Kjh-qa_rail .Kjh-qa_searchButton{border-radius:var(--dsw-radius-md);width:36px;height:36px;color:var(--dsw-alias-label-primary)}.Kjh-qa_rail .Kjh-qa_searchButton:hover{background:var(--dsw-alias-interactive-bg-hover)}.Kjh-qa_listArea{min-height:0;margin-left:-4px;margin-right:calc(-1 * var(--dsh-session-list-edge-inset));flex-direction:column;flex:1;padding-left:4px;display:flex;overflow:visible}.Kjh-qa_rail .Kjh-qa_listArea{margin-left:0;margin-right:0;padding-left:0}.Kjh-qa_treeBody{flex-direction:column;flex:1;min-height:0;display:flex;position:relative}.Kjh-qa_fade{left:0;right:var(--dsh-session-list-edge-inset);background:linear-gradient(to bottom, transparent, var(--dsw-specific-sidebar-fill));pointer-events:none;height:24px;position:absolute;bottom:0}[data-platform=darwin] .Kjh-qa_fade{display:none}.Kjh-qa_wide{animation:Kjh-qa_wide-in .2s var(--ds-ease-in-out)}@keyframes Kjh-qa_wide-in{0%{opacity:0}}.Kjh-qa_list{min-height:0;margin-left:-4px;margin-right:var(--dsh-session-list-scrollbar-offset);padding-left:4px;padding-right:calc(var(--dsh-session-list-edge-inset) - var(--dsh-session-list-scrollbar-width) - var(--dsh-session-list-scrollbar-offset));scrollbar-gutter:stable;flex:1;padding-bottom:16px;overflow-y:auto}.Kjh-qa_flatList>*+*,.Kjh-qa_searchTree>[role=treeitem]+[role=treeitem],.Kjh-qa_groupSection>*+*{margin-top:2px}.Kjh-qa_searchStatus{color:var(--dsw-alias-label-tertiary);padding:10px 12px;font-size:12px;line-height:18px}.Kjh-qa_skeletonRow{box-sizing:border-box;align-items:flex-start;gap:8px;min-height:48px;padding:6px 8px 7px;display:flex}.Kjh-qa_skeletonDot{corner-shape:round;border-radius:50%;flex:none;width:16px;height:16px}.Kjh-qa_skeletonBars{flex-direction:column;flex:1;gap:6px;min-width:0;display:flex}.Kjh-qa_skeletonDot,.Kjh-qa_skeletonBar{background:var(--dsw-alias-bg-skeleton);animation:2s cubic-bezier(.36,0,.64,1) infinite Kjh-qa_search-skeleton}.Kjh-qa_skeletonBar{border-radius:var(--dsw-radius-xs);width:65%;height:16px}.Kjh-qa_skeletonBarWide{width:90%;height:13px}@keyframes Kjh-qa_search-skeleton{0%{opacity:1}40%{opacity:.6}80%,to{opacity:1}}.Kjh-qa_groupSection{position:relative}.Kjh-qa_groupSection+.Kjh-qa_groupSection{margin-top:4px}.Kjh-qa_listTopDropIndicator,.Kjh-qa_workspaceDropBefore:before,.Kjh-qa_workspaceDropAfter:after{content:\"\";z-index:1;background:linear-gradient(55deg, transparent calc(50% - 1px), var(--dsw-alias-state-business-primary) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px)) 0 0 / 5px 7px no-repeat, linear-gradient(125deg, transparent calc(50% - 1px), var(--dsw-alias-state-business-primary) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px)) 0 5px / 5px 7px no-repeat, linear-gradient(var(--dsw-alias-state-business-primary) 0 0) 4px 5px / calc(100% - 4px) 2px no-repeat;pointer-events:none;height:12px;position:absolute;left:0;right:0}.Kjh-qa_listTopDropIndicator{top:-8px;left:0;right:var(--dsh-session-list-edge-inset)}.Kjh-qa_listTopDropActive>.Kjh-qa_workspaceDropBefore:first-child:before{display:none}.Kjh-qa_workspaceDropBefore:before{top:-8px}.Kjh-qa_workspaceDropAfter:after{bottom:-8px}.Kjh-qa_sessionOverflowButton{border-radius:var(--dsw-radius-sm);width:100%;height:28px;padding:0 12px 0 calc(28px + var(--dsh-workspace-indent,0px));cursor:pointer;text-align:left;color:var(--dsw-alias-label-tertiary);background:0 0;border:none;font-size:12px}.Kjh-qa_groupSection>.Kjh-qa_sessionOverflowButton{margin-top:0}.Kjh-qa_sessionOverflowButton:hover{color:var(--dsw-alias-label-secondary);background:0 0}.Kjh-qa_empty{color:var(--dsw-alias-label-tertiary);padding:16px 12px;font-size:13px}.Kjh-qa_emptyState{color:var(--dsw-alias-label-tertiary);flex-direction:column;align-items:center;gap:8px;margin-top:80px;padding:0 12px;font-size:13px;line-height:20px;display:flex}.Kjh-qa_emptyState>svg{color:var(--dsw-alias-label-caption);margin-bottom:4px}.Kjh-qa_emptyAction{cursor:pointer;color:var(--dsw-alias-link);background:0 0;border:none;padding:0;font-size:13px;line-height:20px}.Kjh-qa_renameInput{box-sizing:border-box;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-lg);width:100%;height:44px;color:var(--dsw-alias-label-primary);background:0 0;outline:none;padding:7px 14px;font-size:14px;font-weight:400;line-height:22px}.Kjh-qa_renameInput:disabled{color:var(--dsw-alias-label-dimmed)}.Kjh-qa_renameError{color:var(--dsw-alias-state-error-primary);margin-top:8px;font-size:12px;line-height:18px}.Kjh-qa_deleteAction:not(:disabled){color:var(--dsw-alias-state-error-primary)}.Kjh-qa_deleteStatus{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}.Kjh-qa_archiveActivity{color:var(--dsw-alias-label-primary);margin:0 0 8px;padding-left:18px;font-size:13px;line-height:20px}.Kjh-qa_archiveActivity li{overflow-wrap:anywhere}@media (prefers-reduced-motion:reduce){.Kjh-qa_wide,.Kjh-qa_skeletonDot,.Kjh-qa_skeletonBar{animation:none}.Kjh-qa_search,.Kjh-qa_sectionLabel,.Kjh-qa_searchSlot,.Kjh-qa_searchInput,.Kjh-qa_headerActions{transition:none}}";
		const tagId = "dsh-folder-tree/WorkspaceBrowser.module.css";
		syncPluginStyle(tagId, css, "@deepseek-ai/dsh-client-ui-workspace");
		const folderCss = (() => { return [
			":root{--dft-folder-gap:2px}",
			".dft_moveSection{display:flex;flex-direction:column;gap:8px}",
			".dft_moveHint{margin:0;color:var(--dsw-alias-text-secondary);font-size:12px;line-height:18px}",
			".dft_moveList{display:flex;flex-direction:column;gap:2px;max-height:45vh;overflow:auto}",
			".dft_moveRow{display:flex;align-items:center;width:100%;min-height:32px;padding:6px 8px;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}",
			".dft_moveRow:hover{background:var(--dsw-alias-bg-hover)}",
			".dft_moveRow:disabled{opacity:.6;cursor:default}",
			".dft_folderSection{position:relative}",
			".dft_folderRow span.dft_folderChevron{display:inline-flex;color:var(--dsw-alias-label-tertiary)}",
			".dft_folderRow:hover span.dft_folderChevron{color:var(--dsw-alias-label-secondary)}",
			".dft_folderRow .dft_folderTitle{font-weight:500}",
			".dft_folderRow .dft_folderTitleRow{flex-direction:row;align-items:center;gap:0}",
			".dft_folderRow .dft_folderTitleRow .dft_folderTitle{flex:0 1 auto}",
			".dft_coloredRow{position:relative;isolation:isolate}",
			".dft_coloredRow::before{content:\"\";position:absolute;inset:0;border-radius:inherit;background:color-mix(in srgb,var(--dft-row) 28%,transparent);pointer-events:none;z-index:-1}",
			"@media (prefers-color-scheme:dark){.dft_coloredRow::before{background:color-mix(in srgb,var(--dft-row) 14%,transparent)}}",
			".JoiKIa_sessionRow.dft_coloredRow::before{background:color-mix(in srgb,var(--dft-row) 38%,transparent)}",
			"@media (prefers-color-scheme:dark){.JoiKIa_sessionRow.dft_coloredRow::before{background:color-mix(in srgb,var(--dft-row) 22%,transparent)}}",
			".dft_coloredRow.JoiKIa_selected::before{background:color-mix(in srgb,var(--dft-row) 46%,transparent)}",
			".JoiKIa_sessionRow.dft_coloredRow.JoiKIa_selected::before{background:color-mix(in srgb,var(--dft-row) 56%,transparent)}",
			"@media (prefers-color-scheme:dark){.dft_coloredRow.JoiKIa_selected::before{background:color-mix(in srgb,var(--dft-row) 26%,transparent)}}",
			"@media (prefers-color-scheme:dark){.JoiKIa_sessionRow.dft_coloredRow.JoiKIa_selected::before{background:color-mix(in srgb,var(--dft-row) 34%,transparent)}}",
			".dft_quickFilterRow{flex:0 0 32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;align-self:flex-start!important}",
			".dft_workspaceRow{flex:0 0 48px!important;height:48px!important;min-height:48px!important;max-height:48px!important;align-self:flex-start!important}",
			".dft_sessionText{display:flex;flex-direction:column;justify-content:center;gap:1px;min-width:0;flex:1}",
			".dft_sessionText .JoiKIa_title{flex:0 0 auto}",
			".dft_sessionWorkspace{font-size:12px;line-height:16px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".dft_workspaceSlot{align-self:flex-start!important;margin-top:6px}",
			".dft_workspaceTime{align-self:flex-start!important;margin-top:6px}",
			"@keyframes dft_reveal_flash{0%{box-shadow:inset 0 0 0 2px transparent}12%,55%{box-shadow:inset 0 0 0 2px var(--dsw-alias-state-business-primary)}100%{box-shadow:inset 0 0 0 2px transparent}}",
			".dft_revealedRow{animation:dft_reveal_flash 1.8s ease-out 1}",
			"@media (prefers-reduced-motion:reduce){.dft_revealedRow{animation:none}}",
			".dft_rowLifted{z-index:30}",
			".dft_doneBadge{position:relative}",
			".dft_doneBadge::after{content:\"\";position:absolute;right:-1px;bottom:0;width:5px;height:5px;border-radius:999px;background:var(--dsw-alias-state-success-primary,#2f9f6e);box-shadow:0 0 0 1.5px var(--dsw-alias-bg-base,#fff)}",
			".dft_busySpin{color:var(--dsw-alias-state-error-primary,#e5484d);animation:dft-spin .9s linear infinite;transform-origin:50% 50%;display:block}",
			"@keyframes dft-spin{to{transform:rotate(360deg)}}",
			"@media (prefers-reduced-motion:reduce){.dft_busySpin{animation-duration:2.6s}}",
			".dft_colorSwatchCustom{position:relative;overflow:hidden}",
			".dft_colorSwatchRing{width:12px;height:12px;border-radius:50%;background:conic-gradient(#da5a52,#e08a2e,#d9a227,#3f9f6e,#2f9ba8,#8a63d2,#d2649d,#da5a52);box-shadow:inset 0 0 0 .5px rgba(0,0,0,.18)}",
			".dft_colorInput{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:none;padding:0;cursor:pointer}",
			".dft_colorPicker{position:fixed;z-index:60;display:flex;align-items:center;gap:2px;padding:6px 8px;border-radius:12px;background:var(--dsw-alias-bg-base);box-shadow:0 0 0 .5px var(--dsw-alias-border-l4),0 4px 14px rgba(0,0,0,.12),0 1px 3px rgba(0,0,0,.08);animation:dft-pop-in .12s ease-out}",
			".dft_colorSwatch{box-sizing:border-box;width:24px;height:24px;padding:0;border:none;border-radius:6px;background:0 0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}",
			".dft_colorSwatch:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".dft_colorSwatchSelected .dft_colorSwatchDot,.dft_colorSwatchSelected .dft_colorSwatchNone{box-shadow:0 0 0 1.5px var(--dsw-alias-bg-base),0 0 0 3px var(--dft-dot,var(--dsw-alias-label-tertiary))}",
			".dft_colorSwatchSelected .dft_colorSwatchRing{box-shadow:inset 0 0 0 .5px rgba(0,0,0,.18),0 0 0 1.5px var(--dsw-alias-bg-base),0 0 0 3px var(--dft-dot,var(--dsw-alias-label-tertiary))}",
			".dft_colorSwatch:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}",
			".dft_colorSwatchDot{width:12px;height:12px;border-radius:50%;background:var(--dft-dot);box-shadow:inset 0 0 0 .5px rgba(0,0,0,.12)}",
			".dft_colorSwatchNone{width:12px;height:12px;border-radius:50%;border:1.5px solid var(--dsw-alias-label-tertiary);box-sizing:border-box}",
			"@keyframes dft-pop-in{from{opacity:0;transform:translateY(-2px)}}",
			"@media (prefers-reduced-motion:reduce){.dft_colorPicker{animation:none}}",
			".dft_folderRow.dft_folderDropActive{background:var(--dsw-alias-interactive-bg-hover);box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary)}",
			".dft_folderRow.dft_folderDropInvalid{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,transparent);box-shadow:inset 0 0 0 2px var(--dsw-alias-state-error-primary)}",
			".dft_folderRow.dft_folderDragging{opacity:.45;background:transparent!important}",
			".dft_workspaceDragging{opacity:.45;background:transparent!important}",
			".dft_listFirst[class*=\"workspaceDropBefore\"]:before{top:-2px;background:linear-gradient(var(--dsw-alias-state-business-primary) 0 0) 0 5px/100% 2px no-repeat}",
			".dft_folderCount{color:var(--dsw-alias-label-dimmed);font-size:12px;line-height:16px;margin-left:6px}",
			".dft_draftRow{cursor:default}",
			".dft_nameInput{box-sizing:border-box;min-width:0;flex:1;height:22px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-sm);background:0 0;color:var(--dsw-alias-label-primary);outline:none;padding:0 6px;font:inherit;font-size:13px;line-height:20px}",
			".dft_nameInput:focus{border-color:var(--dsw-alias-state-business-primary)}",
			".dft_nameInputInvalid{border-color:var(--dsw-alias-state-error-primary)}",
			".dft_nameInput::placeholder{color:var(--dsw-alias-label-tertiary)}",
			".dft_nameError{color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px;padding:0 8px 2px calc(28px + var(--dsh-workspace-indent,0px))}",
			".dft_nameCancel{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:22px;height:22px;padding:0;border:0;border-radius:var(--dsw-radius-sm);background:0 0;color:var(--dsw-alias-label-tertiary);cursor:pointer}",
			".dft_nameCancel:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".dft_nameCancel:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}",
			"[data-dsh-folder-tree] .Kjh-qa_headerActions:not(.Kjh-qa_headerActionsHidden){max-width:120px}",
			".dft_emptyHint{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;padding:2px 8px 4px calc(28px + var(--dsh-workspace-indent,0px))}",
			"[data-dsh-folder-tree=\"1\"]{--dsw-alias-state-business-primary:#2f5fd0}",
			"html:not([style*=\"color-scheme: dark\"]) [data-dsh-folder-tree=\"1\"]{--dsw-alias-link:#2f5fd0}",
			"html[style*=\"color-scheme: dark\"] [data-dsh-folder-tree=\"1\"]{--dsw-alias-state-business-primary:#8fb8ff}",
			"@media (prefers-color-scheme: dark){html:not([style*=\"color-scheme: light\"]) [data-dsh-folder-tree=\"1\"]{--dsw-alias-state-business-primary:#8fb8ff}}",
			".dft_filterTabs{display:flex;flex-wrap:wrap;align-items:center;align-content:center;gap:3px 2px;flex:1 1 0%;min-width:0;max-width:100%;overflow:visible}",
			"[data-dsh-folder-tree=\"1\"] > div:has(> .dft_filterTabs){height:auto;min-height:36px;overflow:visible}",
			"[data-dsh-folder-tree] .Kjh-qa_searchSlot:not(.Kjh-qa_searchSlotExpanded){flex:0 0 28px!important;width:28px!important;min-width:28px!important;max-width:28px!important}",
			"[data-dsh-folder-tree] .Kjh-qa_searchSlotExpanded{flex:1 1 auto!important;width:auto!important;min-width:0!important;max-width:100%!important}",
			".dft_filterTab{box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;flex:none;max-width:168px;height:22px;padding:0 4px;border:0;border-radius:6px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;line-height:16px;white-space:nowrap;cursor:pointer;transition:background-color .12s ease,color .12s ease}\n.dft_filterTab>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis}",
			".dft_filterTab:hover{background:var(--dsw-alias-interactive-bg-active);color:var(--dsw-alias-label-primary)}",
			".dft_filterTab[aria-pressed=\"true\"]{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-state-business-primary)}",
			".dft_filterTab[aria-pressed=\"true\"]:hover{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-state-business-primary)}",
			".dft_filterTab:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			".dft_filterTabCount{color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px;font-variant-numeric:tabular-nums}",
			".dft_filterTab[aria-pressed=\"true\"] .dft_filterTabCount{color:var(--dsw-alias-state-business-primary);opacity:.72}",
			".dft_workspaceFilterBar{display:flex;align-items:center;gap:4px;flex:none;padding:0 4px 4px;min-height:24px}",
			".dft_workspaceFilter{box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:230px;height:24px;padding:0 6px;border:0;border-radius:6px;background:0 0;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;line-height:16px;cursor:pointer;flex:0 1 auto}",
			".dft_workspaceFilter:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".dft_workspaceFilter[data-active=\"true\"]{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-state-business-primary)}",
			".dft_workspaceFilter[data-active=\"true\"]:hover{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-state-business-primary)}",
			".dft_workspaceFilter:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			".dft_workspaceFilterLabel{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".dft_workspaceFilterMenu{min-width:200px;max-width:280px}",
			".dft_groupSwitch{box-sizing:border-box;display:inline-flex;align-items:center;gap:1px;flex:none;height:24px;margin-left:auto;padding:1px;border-radius:7px;background:var(--dsw-alias-interactive-bg-hover)}",
			".dft_groupOption{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:0;border-radius:5px;background:0 0;color:var(--dsw-alias-label-tertiary);cursor:pointer}",
			".dft_groupOption:hover{background:var(--dsw-alias-interactive-bg-active);color:var(--dsw-alias-label-primary)}",
			".dft_groupOption[aria-pressed=\"true\"]{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-state-business-primary);box-shadow:0 0 0 .5px var(--dsw-alias-border-l4)}",
			".dft_groupOption[aria-pressed=\"true\"]:hover{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-state-business-primary)}",
			".dft_groupOption:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			".dft_groupedList{padding-top:2px}",
			".dft_groupSection{display:flex;flex-direction:column;gap:2px}",
			".dft_groupSection+.dft_groupSection{margin-top:8px}",
			".dft_groupHeading{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:5px;height:24px;padding:0 4px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:16px;font-weight:500}",
			".dft_groupHeading>svg{flex:none;color:var(--dsw-alias-label-caption)}",
			".dft_groupTitle{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".dft_groupCount{flex:none;margin-left:auto;color:var(--dsw-alias-label-caption);font-size:11px;font-variant-numeric:tabular-nums}",
			".dft_groupAdd{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:0 0;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color .12s ease,color .12s ease}",
			".dft_groupAdd:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".dft_groupAdd:active{background:var(--dsw-alias-interactive-bg-active)}",
			".dft_groupAdd:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			"@media (prefers-reduced-motion:reduce){.dft_groupAdd{transition:none}}",
			".dft_tabSettings{display:flex;flex-direction:column;gap:10px;max-height:52vh;overflow-y:auto;padding-right:2px}",
			".dft_tabSettingsEmpty{padding:14px 4px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px}",
			".dft_tabSettingsRow{position:relative;display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--dsw-alias-label-tertiary);border-radius:8px;background:var(--dsw-alias-bg-base)}",
			".dft_tabSettingsRow[data-drop=\"before\"]::before,.dft_tabSettingsRow[data-drop=\"after\"]::after{content:\"\";z-index:1;background:linear-gradient(55deg,transparent calc(50% - 1px),var(--dsw-alias-state-business-primary) calc(50% - 1px) calc(50% + 1px),transparent calc(50% + 1px)) 0 0 / 5px 7px no-repeat,linear-gradient(125deg,transparent calc(50% - 1px),var(--dsw-alias-state-business-primary) calc(50% - 1px) calc(50% + 1px),transparent calc(50% + 1px)) 0 5px / 5px 7px no-repeat,linear-gradient(var(--dsw-alias-state-business-primary) 0 0) 4px 5px / calc(100% - 4px) 2px no-repeat;pointer-events:none;height:12px;position:absolute;left:0;right:4px}",
			".dft_tabSettingsRow[data-drop=\"before\"]::before{top:-7px}",
			".dft_tabSettingsRow:first-child[data-drop=\"before\"]::before{top:0}",
			".dft_tabSettingsRow[data-drop=\"after\"]::after{bottom:-7px}",
			".dft_tabSettingsTop{display:flex;align-items:flex-start;gap:6px}",
			".dft_tabNameField{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}",
			".dft_tabDrag{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:22px;height:30px;flex:none;padding:0;border:0;border-radius:6px;background:0 0;color:var(--dsw-alias-label-tertiary);cursor:grab}",
			".dft_tabDrag:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".dft_tabDrag:active{cursor:grabbing}",
			".dft_tabDrag:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			".dft_tabSettingsRow[data-dragging=\"true\"]{opacity:.65}",
			".dft_tabName{box-sizing:border-box;width:100%;min-width:0;height:30px;padding:0 8px;border:1px solid var(--dsw-alias-label-tertiary);border-radius:6px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:13px;line-height:18px}",
			".dft_tabName::placeholder{color:var(--dsw-alias-label-secondary)}",
			".dft_tabName:focus{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-1px}",
			".dft_tabName[aria-invalid=\"true\"]{border-color:var(--dsw-alias-state-error-primary)}",
			".dft_tabRemove{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;flex:none;padding:0;border:0;border-radius:6px;background:0 0;color:var(--dsw-alias-label-tertiary);cursor:pointer}",
			".dft_tabRemove:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-state-error-primary)}",
			".dft_tabRemove:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			".dft_tabHide{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;flex:none;padding:0;border:0;border-radius:6px;background:0 0;color:var(--dsw-alias-label-tertiary);cursor:pointer}",
			".dft_tabHide:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".dft_tabHide[aria-pressed=\"true\"]{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-state-business-primary)}",
			".dft_tabHide:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			".dft_tabSettingsRow[data-hidden=\"true\"]{background:var(--dsw-alias-interactive-bg-hover)}",
			".dft_tabDates{display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap}",
			".dft_tabDateField{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1 1 140px}",
			".dft_tabDateLabel{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:16px}",
			".dft_tabDate{box-sizing:border-box;width:100%;height:30px;padding:0 8px;border:1px solid var(--dsw-alias-label-tertiary);border-radius:6px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:13px;line-height:18px}",
			".dft_tabDate:focus{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-1px}",
			".dft_tabConditions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}",
			".dft_tabField{display:flex;flex-direction:column;gap:4px;min-width:0}",
			".dft_tabFieldLabel{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:14px}",
			".dft_tabSelect{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:space-between;gap:4px;width:100%;min-width:0;height:30px;padding:0 7px;border:1px solid var(--dsw-alias-label-tertiary);border-radius:6px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:12px;line-height:16px;cursor:pointer}",
			".dft_tabSelect:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".dft_tabSelect:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-1px}",
			".dft_tabSelectLabel{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".dft_tabSelect>svg{flex:none;color:var(--dsw-alias-label-tertiary)}",
			".dft_tabMultiField{min-width:0;grid-column:span 2}",
			".dft_multiPanel{display:flex;flex-direction:column;gap:2px;max-height:180px;overflow:auto;margin-top:2px;padding:4px;border:1px solid var(--dsw-alias-label-tertiary);border-radius:6px;background:var(--dsw-alias-bg-base);box-shadow:0 6px 18px #00000014}",
			".dft_multiOption{box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;height:26px;padding:0 5px;border:0;border-radius:4px;background:0 0;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:12px;line-height:16px;text-align:left;cursor:pointer}",
			".dft_multiOption:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".dft_multiOption:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			".dft_multiCheck{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:14px;height:14px;border:1.5px solid var(--dsw-alias-label-tertiary);border-radius:3px;background:var(--dsw-alias-bg-base)}",
			".dft_multiOption[data-checked=\"true\"] .dft_multiCheck{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary)}",
			".dft_multiOption[data-checked=\"true\"] .dft_multiCheck::after{content:\"\";width:6px;height:3px;border-left:1.5px solid #fff;border-bottom:1.5px solid #fff;transform:translateY(-1px) rotate(-45deg)}",
			".dft_multiLabel{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".dft_tabSettingsActions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
			".dft_tabOutlineButton{--dsh-button-outline-color:var(--dsw-alias-label-tertiary)}",
			".dft_tabSettingsError{color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px}",
			".dft_tabFieldError{color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 92%,#000);font-size:12px;line-height:16px}",
			".dft_searchFilters{box-sizing:border-box;display:flex;align-items:center;gap:6px;flex:none;padding:0 8px 6px}",
			".dft_searchScope{box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:126px;height:22px;padding:0 6px 0 5px;border:0;border-radius:6px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;line-height:16px;cursor:pointer}",
			".dft_searchScope:hover{background:var(--dsw-alias-interactive-bg-active);color:var(--dsw-alias-label-primary)}",
			".dft_searchScope:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			".dft_searchScopeLabel{min-width:0;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".dft_searchModeGroup{box-sizing:border-box;display:inline-flex;align-items:center;gap:2px;flex:none;margin-left:auto;padding:1px;border-radius:6px;background:var(--dsw-alias-interactive-bg-hover)}",
			".dft_searchMode{box-sizing:border-box;height:20px;padding:0 6px;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;line-height:16px;white-space:nowrap;cursor:pointer}",
			".dft_searchMode:hover{color:var(--dsw-alias-label-primary)}",
			".dft_searchMode[aria-pressed=\"true\"]{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-label-primary);box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary)}",
			".dft_searchMode:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			".dft_searchScope{position:relative}",
			".dft_searchMode{position:relative}",
			".dft_searchHitArea{position:absolute;inset:-4px 0;border-radius:8px;background:transparent}",
			".dft_searchQuestionPrimary{white-space:normal!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:20px}",
			".dft_searchFolder .JoiKIa_searchResultTitle{font-weight:500}",
			".dft_searchFolder .JoiKIa_slot{color:var(--dsw-alias-label-secondary)}",
			".dft_searchEmpty{color:var(--dsw-alias-label-secondary)}",
			".dft_searchEmptyTitle{color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px}",
			".dft_searchEmptyHint{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}",
			".dft_searchEmpty .Kjh-qa_emptyAction{color:var(--dsw-alias-label-primary);text-decoration:underline;text-underline-offset:2px}",
			".JoiKIa_projectRow.dft_folderRevealed{background:var(--dsw-alias-state-business-tertiary)}",
			".Kjh-qa_sessionOverflowButton{color:var(--dsw-alias-label-secondary)}",
			".dft_selectionToggle[data-active=\"true\"]{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-state-business-primary)}",
			".dft_selectionRow{cursor:pointer}",
			".dft_selectionRowSelected{background:var(--dsw-alias-interactive-bg-active)!important}",
			".dft_selectionBox{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.5px solid var(--dsw-alias-label-tertiary);border-radius:50%;background:var(--dsw-alias-bg-base)}",
			".dft_selectionBox[data-checked=\"true\"]{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary)}",
			".dft_selectionBox[data-checked=\"true\"]::after{content:\"\";width:6px;height:3px;border-left:1.5px solid #fff;border-bottom:1.5px solid #fff;transform:translateY(-1px) rotate(-45deg)}",
			"[data-dsh-folder-tree] .Kjh-qa_root{position:relative}",
			"[data-dsh-folder-tree] .Kjh-qa_listArea.dft_selectionActive{padding-bottom:44px}",
			".dft_selectionBar{box-sizing:border-box;position:fixed;bottom:0;z-index:4;display:flex;align-items:center;gap:10px;min-height:44px;padding:10px 18px;border-top:1px solid var(--dsw-alias-border-l4);background:var(--dsw-specific-sidebar-fill)}",
			".dft_selectionCount{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:16px}",
			".dft_selectionAction{box-sizing:border-box;height:26px;padding:0 8px;border:0;border-radius:6px;background:0 0;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;line-height:16px;white-space:nowrap;cursor:pointer}",
			".dft_selectionAction:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".dft_selectionAction:disabled{color:var(--dsw-alias-label-dimmed);cursor:default}",
			".dft_selectionDelete:not(:disabled){color:var(--dsw-alias-state-error-primary)}",
			".dft_selectionAction:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}",
			"@media (prefers-reduced-motion:reduce){.dft_filterTab{transition:none}}",
			"[data-dsh-folder-tree] .Kjh-qa_sectionHeader{container-type:inline-size}",
			"@container (max-width:290px){.dft_filterTabCount{display:none}}",
			"@container (min-width:291px){.dft_filterTab{padding:0 6px}}"
		].join("\n"); })();
		const folderTagId = "dsh-folder-tree/folder-tree.module.css";
		syncPluginStyle(folderTagId, folderCss, "dsh-folder-tree");
		const folderSettingsTagId = "dsh-folder-tree/folder-tree-settings.module.css";
		syncPluginStyle(folderSettingsTagId, [
			".dft_settingsSection{display:flex;flex-direction:column;gap:28px;padding:8px 0;color:var(--dsw-alias-label-primary)}",
			".dft_settingsHeading{margin:0 0 -4px;font-size:18px;font-weight:500;line-height:28px}",
			".dft_settingsGroup{display:flex;flex-direction:column;gap:10px}",
			".dft_settingsGroupTitle{margin:0;font-size:13px;font-weight:500;line-height:22px}",
			".dft_settingsCard{padding:0 16px;border:1px solid var(--dsw-alias-border-l4);border-radius:20px;background:var(--dsw-alias-bg-base)}",
			".dft_settingsRow{display:flex;align-items:center;gap:24px;padding:16px 0}",
			".dft_settingsRow+.dft_settingsRow{border-top:1px solid var(--dsw-alias-border-l4)}",
			".dft_settingsRowText{display:flex;flex:1;flex-direction:column;gap:4px;min-width:0}",
			".dft_settingsRowTitle{font-size:14px;line-height:20px}",
			".dft_settingsRowDescription{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}",
			".dft_settingsColors{display:flex;flex:none;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:2px;max-width:290px}",
			".dft_settingsColorValue{box-sizing:border-box;width:60px;padding:0 2px 0 6px;text-align:right;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}",
			".dft_settingsError{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}"
		].join("\n"), "dsh-folder-tree");
		var WorkspaceBrowser_module_css_default = {
			"archiveActivity": "Kjh-qa_archiveActivity",
			"clearButton": "Kjh-qa_clearButton",
			"deleteAction": "Kjh-qa_deleteAction",
			"deleteStatus": "Kjh-qa_deleteStatus",
			"empty": "Kjh-qa_empty",
			"emptyAction": "Kjh-qa_emptyAction",
			"emptyState": "Kjh-qa_emptyState",
			"fade": "Kjh-qa_fade",
			"flatList": "Kjh-qa_flatList",
			"groupSection": "Kjh-qa_groupSection",
			"headerActions": "Kjh-qa_headerActions",
			"headerActionsHidden": "Kjh-qa_headerActionsHidden",
			"iconButton": "Kjh-qa_iconButton",
			"list": "Kjh-qa_list",
			"listArea": "Kjh-qa_listArea",
			"listTopDropActive": "Kjh-qa_listTopDropActive",
			"listTopDropIndicator": "Kjh-qa_listTopDropIndicator",
			"rail": "Kjh-qa_rail",
			"renameError": "Kjh-qa_renameError",
			"renameInput": "Kjh-qa_renameInput",
			"root": "Kjh-qa_root",
			"search": "Kjh-qa_search",
			"search-skeleton": "Kjh-qa_search-skeleton",
			"searchButton": "Kjh-qa_searchButton",
			"searchExpanded": "Kjh-qa_searchExpanded",
			"searchInput": "Kjh-qa_searchInput",
			"searchSlot": "Kjh-qa_searchSlot",
			"searchSlotExpanded": "Kjh-qa_searchSlotExpanded",
			"searchStatus": "Kjh-qa_searchStatus",
			"searchTree": "Kjh-qa_searchTree",
			"sectionHeader": "Kjh-qa_sectionHeader",
			"sectionLabel": "Kjh-qa_sectionLabel",
			"sectionLabelHidden": "Kjh-qa_sectionLabelHidden",
			"sessionOverflowButton": "Kjh-qa_sessionOverflowButton",
			"skeletonBar": "Kjh-qa_skeletonBar",
			"skeletonBarWide": "Kjh-qa_skeletonBarWide",
			"skeletonBars": "Kjh-qa_skeletonBars",
			"skeletonDot": "Kjh-qa_skeletonDot",
			"skeletonRow": "Kjh-qa_skeletonRow",
			"treeBody": "Kjh-qa_treeBody",
			"viewOptionsMenu": "Kjh-qa_viewOptionsMenu",
			"wide": "Kjh-qa_wide",
			"wide-in": "Kjh-qa_wide-in",
			"workspaceDropAfter": "Kjh-qa_workspaceDropAfter",
			"workspaceDropBefore": "Kjh-qa_workspaceDropBefore"
		};
		//#endregion
		//#region lib/types/client/rows/WorkspaceBrowser.js
		/**
		* The workspace/session browsing region filling the sidebar shell's
		* `sidebar.workspaces` hole: section header (title + view options + add
		* workspace), search, the grouped tree or flat list, and the workspace
		* dialogs. Wide state renders the full browser; rail state renders the two
		* region icons (search / add workspace) as 36px controls on the shell's shared
		* rail entry path, each requesting expansion through the owner share. Adding
		* is the header button's one action, so it raises the directory flow with no
		* menu in between; the flow and its error dialog live in WorkspacePicker
		* (same package — direct composition, no slot between them). A Session row's
		* "..." menu and hover buttons are the `dsh-folder-tree.session.menu.item`
		* and `dsh-folder-tree.session.row.action` lists rendered through this
		* entry's `renderSlot`; the actions in them, this package's own included,
		* are slot entries with their own behavior, so this component threads no
		* action callbacks and hosts no action surface.
		*/
		/**
		* Column slide length (--ds-transition-duration-slow): rail-search focus waits it out —
		* focus() forces a synchronous layout and would jank the slide.
		*/
		const EXPAND_SLIDE_MS = 300;
		/** Pause between the latest keystroke and a Host content-search request. */
		const SEARCH_DEBOUNCE_MS = 250;
		/** `session.search` wire bound, measured in JavaScript UTF-16 code units. */
		const SEARCH_QUERY_MAX_CODE_UNITS = 500;
		/** Non-blank Session rows visible per Workspace while no Session raises its watermark. */
		const SESSION_WATERMARK_BASE = 5;
		const FOLDER_WATERMARK_KEY = "dsh.folderTree.watermarks.v1";
		const readFolderWatermarks = () => {
			try {
				const raw = globalThis.localStorage?.getItem(FOLDER_WATERMARK_KEY);
				const parsed = raw === null || raw === void 0 ? null : JSON.parse(raw);
				return parsed !== null && typeof parsed === "object" ? parsed : {};
			} catch {
				return {};
			}
		};
		/** Highest watermark that attention-bearing Sessions raise automatically; Show more and search reveals may exceed it. */
		const SESSION_WATERMARK_AUTO_MAX = 50;
		/** Show the blank row plus the first `watermark` non-blank rows, in list order. */
		function watermarkRows(sessions, watermark) {
			let count = 0;
			const rows = sessions.filter((session) => {
				if (session.blank) return true;
				count += 1;
				return count <= watermark;
			});
			return {
				rows,
				hiddenCount: sessions.length - rows.length
			};
		}
		/**
		* Smallest watermark that covers every non-blank row within the automatic maximum that is running, has a running
		* child, awaits the user, carries an unread completion, or is current, and the reveal target at any position.
		*/
		function requiredWatermark(sessions, current, revealSessionId) {
			let index = 0;
			let required = 0;
			for (const session of sessions) {
				if (session.blank) continue;
				index += 1;
				if (index <= SESSION_WATERMARK_AUTO_MAX && (session.running || session.runningSubagentCount > 0 || session.pendingInteraction !== void 0 || session.completed || session.id === current) || session.id === revealSessionId) required = index;
			}
			return required;
		}
		/** Raise each listed group's watermark to its requirement; returns `marks` itself when nothing rises. */
		function raiseWatermarks(marks, required) {
			let raised = marks;
			for (const [key, watermark] of required) if (watermark > (raised[key] ?? SESSION_WATERMARK_BASE)) raised = {
				...raised,
				[key]: watermark
			};
			return raised;
		}
		/** Keep controlled input and RPC payload inside the session.search wire contract. */
		function sanitizeSearchQuery(value) {
			const withoutNul = value.replaceAll("\0", "");
			if (withoutNul.length <= SEARCH_QUERY_MAX_CODE_UNITS) return withoutNul;
			let end = SEARCH_QUERY_MAX_CODE_UNITS;
			const last = withoutNul.charCodeAt(end - 1);
			const next = withoutNul.charCodeAt(end);
			if (last >= 55296 && last <= 56319 && next >= 56320 && next <= 57343) end--;
			return withoutNul.slice(0, end);
		}
		/**
		* Accept the native drag at document level while a row drag is active: row
		* hover still owns the insertion marker, and releasing outside the list must
		* not be rendered as a rejected drop before dragend commits that last marker.
		*/
		function useNativeDragAcceptance(active) {
			(0, react.useEffect)(() => {
				if (!active) return;
				const acceptDrag = (event) => {
					event.preventDefault();
					if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "move";
				};
				const acceptDrop = (event) => {
					event.preventDefault();
				};
				document.addEventListener("dragover", acceptDrag);
				document.addEventListener("drop", acceptDrop);
				return () => {
					document.removeEventListener("dragover", acceptDrag);
					document.removeEventListener("drop", acceptDrop);
				};
			}, [active]);
		}

		const TAB_CONFIG_KEY = "dsh-folder-tree.tabs.v1";
		const MAX_TABS = 8;
		function makeTabId() {
			try {
				return `tab-${globalThis.crypto.randomUUID()}`;
			} catch {
				return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
			}
		}
		function defaultTabs(t) {
			return [
				{ id: "default-color", name: t("colored.tab"), color: "yes", status: "any", time: "any", timeFrom: "", timeTo: "", workspaces: [], folder: "any", hidden: false },
				{ id: "default-pending", name: t("attention.tab"), color: "any", status: "pending", time: "any", timeFrom: "", timeTo: "", workspaces: [], folder: "any", hidden: false },
				{ id: "default-today", name: t("today.tab"), color: "any", status: "any", time: "today", timeFrom: "", timeTo: "", workspaces: [], folder: "any", hidden: false }
			];
		}
		function isLocalDateString(value) {
			return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
		}
		function startOfLocalDateString(value, end = false) {
			if (!isLocalDateString(value)) return null;
			const parts = value.split("-").map(Number);
			const date = new Date(parts[0], parts[1] - 1, parts[2], end ? 23 : 0, end ? 59 : 0, end ? 59 : 0, end ? 999 : 0);
			const stamp = date.getTime();
			return Number.isFinite(stamp) ? stamp : null;
		}
		function formatLocalDateString(date) {
			const year = date.getFullYear();
			const month = String(date.getMonth() + 1).padStart(2, "0");
			const day = String(date.getDate()).padStart(2, "0");
			return `${year}-${month}-${day}`;
		}
		function sanitizeTab(value) {
			if (value === null || typeof value !== "object") return null;
			const id = typeof value.id === "string" && value.id !== "" ? value.id : "";
			const name = typeof value.name === "string" ? value.name.trim() : "";
			const color = value.color === "yes" || value.color === "no" ? value.color : "any";
			const status = value.status === "pending" || value.status === "running" || value.status === "completed" ? value.status : "any";
			const time = value.time === "today" || value.time === "yesterday" || value.time === "last2" || value.time === "last3" || value.time === "last7" || value.time === "custom" ? value.time : "any";
			const timeFrom = isLocalDateString(value.timeFrom) ? value.timeFrom : "";
			const timeTo = isLocalDateString(value.timeTo) ? value.timeTo : "";
			const workspaces = Array.isArray(value.workspaces) ? value.workspaces.filter((entry) => typeof entry === "string") : typeof value.workspace === "string" && value.workspace !== "any" ? [value.workspace] : [];
			const folder = typeof value.folder === "string" ? value.folder : "any";
			const hidden = value.hidden === true;
			if (id === "" || name === "") return null;
			return { id, name: name.slice(0, 24), color, status, time, timeFrom, timeTo, workspaces, folder, hidden };
		}
		function readTabs(t) {
			try {
				const raw = globalThis.localStorage?.getItem(TAB_CONFIG_KEY);
				if (raw === null || raw === void 0) return defaultTabs(t);
				const parsed = JSON.parse(raw);
				if (!Array.isArray(parsed)) return defaultTabs(t);
				const seen = new Set();
				return parsed.slice(0, MAX_TABS).flatMap((value) => {
					const tab = sanitizeTab(value);
					if (tab === null || seen.has(tab.id)) return [];
					seen.add(tab.id);
					return [tab];
				});
			} catch {
				return defaultTabs(t);
			}
		}
		function writeTabs(tabs) {
			try {
				globalThis.localStorage?.setItem(TAB_CONFIG_KEY, JSON.stringify(tabs));
			} catch {}
		}
		function startOfLocalDay(offset = 0) {
			const date = new Date();
			date.setHours(0, 0, 0, 0);
			date.setDate(date.getDate() + offset);
			return date.getTime();
		}
		function tabMatches(tab, session, node, colors, bounds, workspaceIdBySession, folderAncestorIdsBySession) {
			const color = colors[session.id];
			if (tab.color === "yes" && !color) return false;
			if (tab.color === "no" && color) return false;
			if (tab.workspaces.length > 0 && !tab.workspaces.includes(workspaceIdBySession.get(session.id) ?? "")) return false;
			if (tab.folder !== "any") {
				const ancestors = folderAncestorIdsBySession.get(session.id);
				if (tab.folder === "") {
					if ((ancestors?.size ?? 0) > 0) return false;
				} else if (!(ancestors?.has(tab.folder) ?? false)) return false;
			}
			if (tab.status === "running" && !isSessionRunning(node)) return false;
			if (tab.status === "pending" && !isSessionRunning(node) && node.completed !== true) return false;
			if (tab.status === "completed" && node.completed !== true) return false;
			if (tab.time === "today" && !(session.updatedAt >= bounds.today)) return false;
			if (tab.time === "yesterday" && !(session.updatedAt >= bounds.yesterday && session.updatedAt < bounds.today)) return false;
			if (tab.time === "last2" && !(session.updatedAt >= bounds.last2)) return false;
			if (tab.time === "last3" && !(session.updatedAt >= bounds.last3)) return false;
			if (tab.time === "last7" && !(session.updatedAt >= bounds.last7)) return false;
			if (tab.time === "custom") {
				const from = startOfLocalDateString(tab.timeFrom, false);
				const to = startOfLocalDateString(tab.timeTo, true);
				if (from !== null && session.updatedAt < from) return false;
				if (to !== null && session.updatedAt > to) return false;
			}
			return true;
		}
		function TabConditionSelect({ label, value, options, onChange }) {
			const [open, setOpen] = (0, react.useState)(false);
			const current = options.find((option) => option.id === value) ?? options[0];
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "dft_tabField",
				children: [
					(0, react_jsx_runtime.jsx)("span", {
						className: "dft_tabFieldLabel",
						children: label
					}),
					(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
						open,
						onClose: () => setOpen(false),
						items: options.map((option) => ({ id: option.id, label: option.label })),
						selectedIds: [value],
						onSelect: (id) => {
							onChange(id);
							setOpen(false);
						},
						align: "start",
						dense: true,
						portal: true,
						anchor: (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "dft_tabSelect",
							"aria-label": label,
							onClick: () => setOpen((currentOpen) => !currentOpen),
							children: [
								(0, react_jsx_runtime.jsx)("span", { className: "dft_tabSelectLabel", children: current.label }),
								(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, {})
							]
						})
					})
				]
			});
		}
		function TabWorkspaceMulti({ label, value, options, onChange, t }) {
			const [open, setOpen] = (0, react.useState)(false);
			const rootRef = (0, react.useRef)(null);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onPointerDown = (event) => {
					if (!rootRef.current?.contains(event.target)) setOpen(false);
				};
				document.addEventListener("pointerdown", onPointerDown);
				return () => document.removeEventListener("pointerdown", onPointerDown);
			}, [open]);
			const labels = new Map(options.filter((option) => option.id !== "any").map((option) => [option.id, option.label]));
			const summary = value.length === 0 ? t("tabSettings.any") : value.length === 1 ? labels.get(value[0]) ?? t("tabSettings.any") : t("tabSettings.workspaceCount", { n: value.length });
			const toggle = (id) => onChange(value.includes(id) ? value.filter((entry) => entry !== id) : [...value, id]);
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "dft_tabField dft_tabMultiField",
				ref: rootRef,
				children: [
					(0, react_jsx_runtime.jsx)("span", { className: "dft_tabFieldLabel", children: label }),
					(0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "dft_tabSelect",
						"aria-label": label,
						"aria-expanded": open,
						onClick: () => setOpen((currentOpen) => !currentOpen),
						children: [
							(0, react_jsx_runtime.jsx)("span", { className: "dft_tabSelectLabel", children: summary }),
							(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, {})
						]
					}),
					open && (0, react_jsx_runtime.jsxs)("div", {
						className: "dft_multiPanel",
						role: "group",
						"aria-label": label,
						children: [
							(0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "dft_multiOption",
								"data-checked": value.length === 0,
								"aria-pressed": value.length === 0,
								title: t("tabSettings.any"),
								onClick: () => onChange([]),
								children: [
									(0, react_jsx_runtime.jsx)("span", { className: "dft_multiCheck" }),
									(0, react_jsx_runtime.jsx)("span", { className: "dft_multiLabel", children: t("tabSettings.any") })
								]
							}),
							options.filter((option) => option.id !== "any").map((option) => (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "dft_multiOption",
								"data-checked": value.includes(option.id),
								"aria-pressed": value.includes(option.id),
								title: option.label,
								onClick: () => toggle(option.id),
								children: [
									(0, react_jsx_runtime.jsx)("span", { className: "dft_multiCheck" }),
									(0, react_jsx_runtime.jsx)("span", { className: "dft_multiLabel", children: option.label })
								]
							}))
						]
					})
				]
			});
		}
		function TabSettingsDialog({ open, tabs, workspaces = [], folders = [], onClose, onSave, t }) {
			const [draft, setDraft] = (0, react.useState)([]);
			const [error, setError] = (0, react.useState)(null);
			const [invalidIds, setInvalidIds] = (0, react.useState)([]);
			const [draggingId, setDraggingId] = (0, react.useState)(null);
			const [dropHint, setDropHint] = (0, react.useState)(null);
			const [moveStatus, setMoveStatus] = (0, react.useState)("");
			const listRef = (0, react.useRef)(null);
			const handlesRef = (0, react.useRef)(new Map());
			(0, react.useEffect)(() => {
				if (!open) return;
				setDraft(tabs.map((tab) => ({ ...tab })));
				setError(null);
				setInvalidIds([]);
				setDraggingId(null);
				setDropHint(null);
				setMoveStatus("");
			}, [open, tabs]);
			useNativeDragAcceptance(draggingId !== null);
			const update = (id, patch) => {
				setDraft((current) => current.map((tab) => tab.id === id ? { ...tab, ...patch } : tab));
				if (patch.name !== void 0) {
					setError(null);
					setInvalidIds([]);
				}
			};
			const reorder = (id, targetId, after) => {
				const from = draft.findIndex((tab) => tab.id === id);
				const target = draft.findIndex((tab) => tab.id === targetId);
				if (from < 0 || target < 0 || from === target) return;
				const next = draft.slice();
				const [item] = next.splice(from, 1);
				let index = target + (after ? 1 : 0);
				if (from < index) index -= 1;
				if (index === from) return;
				next.splice(index, 0, item);
				setDraft(next);
				setMoveStatus(t("tabSettings.moved", { name: item.name, n: index + 1 }));
			};
			const moveWithKeyboard = (event, id) => {
				if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
				if (event.altKey || event.ctrlKey || event.metaKey) return;
				event.preventDefault();
				const from = draft.findIndex((tab) => tab.id === id);
				const to = from + (event.key === "ArrowUp" ? -1 : 1);
				if (from < 0 || to < 0 || to >= draft.length) return;
				const next = draft.slice();
				const [item] = next.splice(from, 1);
				next.splice(to, 0, item);
				setDraft(next);
				setMoveStatus(t("tabSettings.moved", { name: item.name, n: to + 1 }));
				window.requestAnimationFrame(() => {
					handlesRef.current.get(id)?.focus();
				});
			};
			const add = () => {
				if (draft.length >= MAX_TABS) return;
				setDraft((current) => [...current, { id: makeTabId(), name: t("tabSettings.newName"), color: "any", status: "any", time: "any", timeFrom: "", timeTo: "", workspaces: [], folder: "any", hidden: false }]);
			};
			const focusInvalidName = (id) => {
				window.requestAnimationFrame(() => {
					const input = listRef.current?.querySelector(`[data-tab-id="${id}"] .dft_tabName`);
					input?.focus();
				});
			};
			const save = () => {
				const next = draft.map((tab) => ({ ...tab, name: tab.name.trim() }));
				const empty = next.filter((tab) => tab.name === "").map((tab) => tab.id);
				if (empty.length > 0) {
					setError(t("tabSettings.error.empty"));
					setInvalidIds(empty);
					focusInvalidName(empty[0]);
					return;
				}
				const counts = new Map();
				for (const tab of next) counts.set(tab.name, (counts.get(tab.name) ?? 0) + 1);
				const duplicate = next.filter((tab) => counts.get(tab.name) > 1).map((tab) => tab.id);
				if (duplicate.length > 0) {
					setError(t("tabSettings.error.duplicate"));
					setInvalidIds(duplicate);
					focusInvalidName(duplicate[0]);
					return;
				}
				onSave(next);
				onClose();
			};
			const colorOptions = [
				{ id: "any", label: t("tabSettings.any") },
				{ id: "yes", label: t("tabSettings.colorYes") },
				{ id: "no", label: t("tabSettings.colorNo") }
			];
			const statusOptions = [
				{ id: "any", label: t("tabSettings.any") },
				{ id: "pending", label: t("tabSettings.statusPending") },
				{ id: "running", label: t("tabSettings.statusRunning") },
				{ id: "completed", label: t("tabSettings.statusCompleted") }
			];
			const timeOptions = [
				{ id: "any", label: t("tabSettings.any") },
				{ id: "today", label: t("tabSettings.timeToday") },
				{ id: "yesterday", label: t("tabSettings.timeYesterday") },
				{ id: "last2", label: t("tabSettings.timeLast2") },
				{ id: "last3", label: t("tabSettings.timeLast3") },
				{ id: "last7", label: t("tabSettings.timeLast7") },
				{ id: "custom", label: t("tabSettings.timeCustom") }
			];
			const updateTime = (tab, id) => {
				if (id === "custom" && tab.timeFrom === "" && tab.timeTo === "") {
					const now = new Date();
					const from = new Date(now);
					from.setDate(from.getDate() - 6);
					update(tab.id, { time: id, timeFrom: formatLocalDateString(from), timeTo: formatLocalDateString(now) });
					return;
				}
				update(tab.id, { time: id });
			};
			const workspaceOptions = [
				{ id: "any", label: t("tabSettings.any") },
				...workspaces.map((workspace) => ({ id: workspace.id, label: workspace.label })),
				{ id: "", label: t("tabSettings.ungrouped") }
			];
			const folderOptionsFor = (selectedWorkspaces) => [
				{ id: "any", label: t("tabSettings.any") },
				{ id: "", label: t("tabSettings.noFolder") },
				...folders.filter((folder) => selectedWorkspaces.length === 0 || selectedWorkspaces.includes(folder.workspaceId)).map((folder) => ({ id: folder.id, label: folder.label }))
			];
			const dropPlacementAt = (clientY) => {
				const list = listRef.current;
				if (list === null) return null;
				let last = null;
				for (const node of list.querySelectorAll(".dft_tabSettingsRow")) {
					const id = node.getAttribute("data-tab-id");
					if (id === null || id === draggingId) continue;
					last = id;
					const rect = node.getBoundingClientRect();
					if (clientY < rect.top + rect.height / 2) return { id, after: false };
				}
				return last === null ? null : { id: last, after: true };
			};
			return (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
				open,
				onClose,
				closeLabel: t("close"),
				title: t("tabSettings.title"),
				description: t("tabSettings.desc"),
				footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "outline",
						className: "dft_tabOutlineButton",
						onClick: onClose,
						children: t("cancel")
					}),
					(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "primary",
						onClick: save,
						children: t("tabSettings.save")
					})
				] }),
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "dft_tabSettings",
						ref: listRef,
						onDragOver: (event) => {
							if (draggingId === null) return;
							event.preventDefault();
							event.dataTransfer.dropEffect = "move";
							const list = listRef.current;
							if (list !== null) {
								const bounds = list.getBoundingClientRect();
								if (event.clientY < bounds.top + 36) list.scrollTop -= 16;
								else if (event.clientY > bounds.bottom - 36) list.scrollTop += 16;
							}
							const row = event.target instanceof Element ? event.target.closest(".dft_tabSettingsRow") : null;
							if (row !== null) return;
							const placement = dropPlacementAt(event.clientY);
							if (placement === null) return;
							setDropHint((current) => current !== null && current.id === placement.id && current.after === placement.after ? current : placement);
						},
						onDrop: (event) => {
							if (draggingId === null || event.defaultPrevented) return;
							event.preventDefault();
							const row = event.target instanceof Element ? event.target.closest(".dft_tabSettingsRow") : null;
							if (row !== null) {
								const id = row.getAttribute("data-tab-id");
								if (id !== null && id !== draggingId) {
									const rect = row.getBoundingClientRect();
									reorder(draggingId, id, event.clientY > rect.top + rect.height / 2);
								}
							} else {
								const placement = dropPlacementAt(event.clientY);
								if (placement !== null) reorder(draggingId, placement.id, placement.after);
							}
							setDraggingId(null);
							setDropHint(null);
						},
						children: [
							draft.length === 0 && (0, react_jsx_runtime.jsx)("div", {
								className: "dft_tabSettingsEmpty",
								children: t("tabSettings.empty")
							}),
							draft.map((tab) => (0, react_jsx_runtime.jsxs)("div", {
								className: `dft_tabSettingsRow${tab.hidden ? " dft_tabSettingsRowHidden" : ""}`,
								"data-hidden": tab.hidden,
								"data-tab-id": tab.id,
								"data-dragging": draggingId === tab.id ? "true" : void 0,
								"data-drop": draggingId !== null && draggingId !== tab.id && dropHint !== null && dropHint.id === tab.id ? dropHint.after ? "after" : "before" : void 0,
								onDragOver: (event) => {
									if (draggingId === null || draggingId === tab.id) return;
									event.preventDefault();
									event.dataTransfer.dropEffect = "move";
									const rect = event.currentTarget.getBoundingClientRect();
									const after = event.clientY > rect.top + rect.height / 2;
									setDropHint((current) => current !== null && current.id === tab.id && current.after === after ? current : { id: tab.id, after });
								},
								onDrop: (event) => {
									if (draggingId === null) return;
									event.preventDefault();
									if (draggingId !== tab.id) {
										const rect = event.currentTarget.getBoundingClientRect();
										reorder(draggingId, tab.id, event.clientY > rect.top + rect.height / 2);
									}
									setDraggingId(null);
									setDropHint(null);
								},
								children: [
									(0, react_jsx_runtime.jsxs)("div", {
										className: "dft_tabSettingsTop",
										children: [
											(0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "dft_tabDrag",
												draggable: true,
												ref: (node) => {
													if (node === null) handlesRef.current.delete(tab.id);
													else handlesRef.current.set(tab.id, node);
												},
												"aria-label": t("tabSettings.reorder", { name: tab.name }),
												"aria-keyshortcuts": "ArrowUp ArrowDown",
												title: t("tabSettings.reorderHint"),
												onDragStart: (event) => {
													setDraggingId(tab.id);
													setDropHint(null);
													setMoveStatus("");
													event.dataTransfer.effectAllowed = "move";
													event.dataTransfer.setData("text/plain", tab.id);
												},
												onDragEnd: () => {
													setDraggingId(null);
													setDropHint(null);
												},
												onKeyDown: (event) => moveWithKeyboard(event, tab.id),
												children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconDragDotsFillRegular, {})
											}),
											(0, react_jsx_runtime.jsxs)("div", {
												className: "dft_tabNameField",
												children: [
													(0, react_jsx_runtime.jsx)("input", {
														className: "dft_tabName",
														value: tab.name,
														maxLength: 24,
														"aria-label": t("tabSettings.name"),
														"aria-invalid": invalidIds.includes(tab.id) || void 0,
														"aria-describedby": invalidIds.includes(tab.id) ? `dft-tab-name-error-${tab.id}` : void 0,
														placeholder: t("tabSettings.name"),
														onChange: (event) => update(tab.id, { name: event.currentTarget.value })
													}),
													invalidIds.includes(tab.id) && error !== null && (0, react_jsx_runtime.jsx)("span", {
														id: `dft-tab-name-error-${tab.id}`,
														className: "dft_tabFieldError",
														role: invalidIds[0] === tab.id ? "alert" : void 0,
														children: error
													})
												]
											}),
											(0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "dft_tabHide",
												"aria-label": tab.hidden ? t("tabSettings.show") : t("tabSettings.hide"),
												title: tab.hidden ? t("tabSettings.show") : t("tabSettings.hide"),
												"aria-pressed": tab.hidden,
												onClick: () => update(tab.id, { hidden: !tab.hidden }),
												children: tab.hidden ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconEyeOffOutlineRegular, {}) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconEyeOutlineRegular, {})
											}),
											(0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "dft_tabRemove",
												"aria-label": t("tabSettings.remove"),
												onClick: () => {
													setDraft((current) => current.filter((entry) => entry.id !== tab.id));
													setInvalidIds((current) => current.filter((entry) => entry !== tab.id));
												},
												children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconTrashOutlineRegular, {})
											})
										]
									}),
									(0, react_jsx_runtime.jsxs)("div", {
										className: "dft_tabConditions",
										children: [
											(0, react_jsx_runtime.jsx)(TabConditionSelect, {
												label: t("tabSettings.color"),
												value: tab.color,
												options: colorOptions,
												onChange: (id) => update(tab.id, { color: id })
											}),
											(0, react_jsx_runtime.jsx)(TabConditionSelect, {
												label: t("tabSettings.status"),
												value: tab.status,
												options: statusOptions,
												onChange: (id) => update(tab.id, { status: id })
											}),
											(0, react_jsx_runtime.jsx)(TabConditionSelect, {
												label: t("tabSettings.time"),
												value: tab.time,
												options: timeOptions,
												onChange: (id) => updateTime(tab, id)
											}),
											(0, react_jsx_runtime.jsx)(TabWorkspaceMulti, {
												label: t("tabSettings.workspace"),
												value: tab.workspaces,
												options: workspaceOptions,
												t,
												onChange: (next) => {
													const nextFolder = tab.folder === "any" || tab.folder === "" ? tab.folder : next.length === 0 || next.some((id) => folders.some((folder) => folder.id === tab.folder && folder.workspaceId === id)) ? tab.folder : "any";
													update(tab.id, { workspaces: next, folder: nextFolder });
												}
											}),
											(0, react_jsx_runtime.jsx)(TabConditionSelect, {
												label: t("tabSettings.folder"),
												value: tab.folder,
												options: folderOptionsFor(tab.workspaces),
												onChange: (id) => update(tab.id, { folder: id })
											})
										]
									}),
									tab.time === "custom" && (0, react_jsx_runtime.jsxs)("div", {
										className: "dft_tabDates",
										children: [
											(0, react_jsx_runtime.jsxs)("label", {
												className: "dft_tabDateField",
												children: [
													(0, react_jsx_runtime.jsx)("span", {
														className: "dft_tabDateLabel",
														children: t("tabSettings.dateFrom")
													}),
													(0, react_jsx_runtime.jsx)("input", {
														type: "date",
														className: "dft_tabDate",
														value: tab.timeFrom,
														max: tab.timeTo || void 0,
														"aria-label": t("tabSettings.dateFrom"),
														onChange: (event) => update(tab.id, { time: "custom", timeFrom: event.currentTarget.value })
													})
												]
											}),
											(0, react_jsx_runtime.jsxs)("label", {
												className: "dft_tabDateField",
												children: [
													(0, react_jsx_runtime.jsx)("span", {
														className: "dft_tabDateLabel",
														children: t("tabSettings.dateTo")
													}),
													(0, react_jsx_runtime.jsx)("input", {
														type: "date",
														className: "dft_tabDate",
														value: tab.timeTo,
														min: tab.timeFrom || void 0,
														"aria-label": t("tabSettings.dateTo"),
														onChange: (event) => update(tab.id, { time: "custom", timeTo: event.currentTarget.value })
													})
												]
											})
										]
									})
								]
							}, tab.id)),
							(0, react_jsx_runtime.jsx)("div", {
								className: Rows_module_css_default.visuallyHidden,
								role: "status",
								"aria-live": "polite",
								"aria-atomic": "true",
								children: moveStatus
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "dft_tabSettingsActions",
								children: [
									(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
										variant: "outline",
										className: "dft_tabOutlineButton",
										disabled: draft.length >= MAX_TABS,
										onClick: add,
										children: t("tabSettings.add")
									}),
									(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
										variant: "outline",
										className: "dft_tabOutlineButton",
										onClick: () => {
											setDraft(defaultTabs(t));
											setError(null);
											setInvalidIds([]);
										},
										children: t("tabSettings.reset")
									})
								]
							})
						]
					})
				]
			});
		}
		/** Grouping, ordering, and archived-filter menu; own open state so it resets with the wide chrome. */
		function ViewOptionsMenu({ groupBy, orderBy, archivedFilter, onGroupPick, onOrderPick, onArchivedFilterPick, onManageTabs, selectionActive = false, onStartSelection, t }) {
			const [open, setOpen] = (0, react.useState)(false);
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
				open,
				onClose: () => {
					setOpen(false);
				},
				items: [
					{
						type: "label",
						id: "group-by",
						text: t("groupBy.label")
					},
					{
						id: "workspace",
						label: t("groupBy.workspace"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, {})
					},
					{
						id: "workspace-tree",
						label: t("groupBy.workspaceTree"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconWorkspaceTreeOutlineRegular, {})
					},
					{
						id: "flat",
						label: t("groupBy.flat"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFlatListOutlineRegular, {})
					},
					{
						type: "separator",
						id: "order-by-separator"
					},
					{
						type: "label",
						id: "order-by",
						text: t("orderBy.label")
					},
					{
						id: "manual",
						label: t("orderBy.manual"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronsUpDownOutlineRegular, {})
					},
					{
						id: "updated",
						label: t("orderBy.updated"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconClockOutlineRegular, {})
					},
					{
						type: "separator",
						id: "archived-filter-separator"
					},
					{
						type: "label",
						id: "filter-by",
						text: t("filterBy.label")
					},
					{
						id: "hide-archived",
						label: t("viewOptions.hideArchived"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconArchiveOffOutlineRegular, {})
					},
					{
						id: "show-archived",
						label: t("viewOptions.showArchived"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconQueueOutlineRegular, {})
					},
					{
						id: "only-archived",
						label: t("viewOptions.onlyArchived"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconArchiveCheckOutlineRegular, {})
					},
					{
						type: "separator",
						id: "selection-separator"
					},
					{
						id: "select-sessions",
						label: selectionActive ? t("selection.exit") : t("selection.enter"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconArchiveCheckOutlineRegular, {})
					},
					{
						type: "separator",
						id: "tab-settings-separator"
					},
					{
						id: "manage-tabs",
						label: t("tabSettings.menu"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconSlidersTwoOutlineRegular, {})
					}
				],
				selectedIds: [
					groupBy,
					orderBy,
					{
						default: "hide-archived",
						show: "show-archived",
						only: "only-archived"
					}[archivedFilter]
				],
				onSelect: (id) => {
					if (id === "workspace" || id === "workspace-tree" || id === "flat") onGroupPick(id);
					else if (id === "manual" || id === "updated") onOrderPick(id);
					else if (id === "hide-archived") onArchivedFilterPick("default");
					else if (id === "show-archived") onArchivedFilterPick("show");
					else if (id === "only-archived") onArchivedFilterPick("only");
					else if (id === "select-sessions") onStartSelection();
					else if (id === "manage-tabs") onManageTabs();
					setOpen(false);
				},
				align: "end",
				dense: true,
				listClassName: WorkspaceBrowser_module_css_default.viewOptionsMenu,
				portal: true,
				anchor: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
					label: t("viewOptions.label"),
					side: "bottom",
					delayMs: 500,
					children: (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: clsx(WorkspaceBrowser_module_css_default.iconButton, WorkspaceBrowser_module_css_default.wide),
						"aria-label": t("viewOptions.label"),
						onClick: () => {
							setOpen((v) => !v);
						},
						children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconSlidersTwoOutlineRegular, {})
					})
				})
			});
		}
		/** The workspace filter is a refinement inside the tab's own workspace condition. */
		function workspaceFilterOptionsForTab(activeTab, displayWorkspaces, hasUngroupedSessions) {
			if (activeTab === null || activeTab.workspaces.length === 0) return {
				workspaces: displayWorkspaces,
				hasUngrouped: hasUngroupedSessions
			};
			const allowed = new Set(activeTab.workspaces);
			return {
				workspaces: displayWorkspaces.filter((workspace) => allowed.has(workspace.workspaceId)),
				hasUngrouped: hasUngroupedSessions && allowed.has("")
			};
		}
		function isWorkspaceFilterInScope(value, options) {
			if (value === null) return true;
			if (value === "") return options.hasUngrouped;
			return options.workspaces.some((workspace) => workspace.workspaceId === value);
		}
		/** Compact workspace scope for the filtered flat lists. */
		function WorkspaceFilterMenu({ workspaces, hasUngrouped, value, onChange, t }) {
			const [open, setOpen] = (0, react.useState)(false);
			const items = [{
				id: "all",
				label: t("workspaceFilter.all"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderOpenRegular, {})
			}, ...workspaces.map((workspace) => ({
				id: workspace.workspaceId,
				label: workspace.title,
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, {})
			}))];
			if (hasUngrouped) items.push({
				type: "separator",
				id: "ungrouped-separator"
			}, {
				id: "ungrouped",
				label: t("workspaceFilter.ungrouped"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconQueueOutlineRegular, {})
			});
			const selectedId = value === null ? "all" : value === "" ? "ungrouped" : value;
			const currentLabel = value === null ? t("workspaceFilter.all") : value === "" ? t("workspaceFilter.ungrouped") : workspaces.find((workspace) => workspace.workspaceId === value)?.title ?? t("workspaceFilter.all");
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
				open,
				onClose: () => {
					setOpen(false);
				},
				items,
				selectedIds: [selectedId],
				onSelect: (id) => {
					onChange(id === "all" ? null : id === "ungrouped" ? "" : id);
					setOpen(false);
				},
				align: "start",
				dense: true,
				listClassName: "dft_workspaceFilterMenu",
				portal: true,
				anchor: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
					label: currentLabel,
					side: "bottom",
					delayMs: 500,
					children: (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "dft_workspaceFilter",
						"data-active": value !== null,
						"aria-label": `${t("workspaceFilter.label")}：${currentLabel}`,
						"aria-haspopup": "menu",
						onClick: () => {
							setOpen((current) => !current);
						},
						children: [
							(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 13 }),
							(0, react_jsx_runtime.jsx)("span", {
								className: "dft_workspaceFilterLabel",
								children: currentLabel
							}),
							(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { size: 12 })
						]
					})
				})
			});
		}
		/** Apply a visible drop to the complete account without removing hidden members. */
		function sessionDragOrder(order, rows, drag, over) {
			const source = rows.find((row) => row.id === drag.sessionId);
			const target = rows.find((row) => row.id === over.id);
			if (source === void 0 || target === void 0 || source.blank || source.pinned !== drag.pinned || target.pinned !== drag.pinned || source.id === target.id || !order.includes(source.id)) return;
			const section = rows.filter((row) => row.pinned === drag.pinned);
			const sourceIndex = section.findIndex((row) => row.id === source.id);
			if (section.filter((row) => row.id !== source.id).findIndex((row) => row.id === target.id) + (over.half === "after" ? 1 : 0) === sourceIndex) return;
			const next = order.filter((id) => id !== source.id);
			const targetIndex = next.indexOf(target.id);
			if (targetIndex === -1) return;
			next.splice(targetIndex + (over.half === "after" ? 1 : 0), 0, source.id);
			return pinCurrentBlank(next, rows.find((row) => row.blank)?.id);
		}
		/** Resolve an insertion side across the Workspace header, descendants, and Sessions. */
		function workspaceGroupHalf(e) {
			const rect = e.currentTarget.getBoundingClientRect();
			return e.clientY < rect.top + rect.height / 2 ? "before" : "after";
		}
		/** The list-empty placeholder — a glyph over the text; the archived-only view names its filter and offers the way back. */
		function EmptySessions({ rowState, onLeaveArchivedOnly, attention = false, colored = false, today = false, tabFiltered = false, workspaceFiltered = false, onShowAll, t }) {
			const archivedOnly = !attention && !colored && !today && !tabFiltered && !workspaceFiltered && rowState.archivedFilter === "only";
			return (0, react_jsx_runtime.jsxs)("div", {
				className: WorkspaceBrowser_module_css_default.emptyState,
				"data-row-key": "empty",
				children: [
					workspaceFiltered ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 24 }) : archivedOnly ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconArchiveOutlineRegular, { size: 24 }) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconQueueOutlineRegular, { size: 24 }),
					(0, react_jsx_runtime.jsx)("div", { children: workspaceFiltered ? t("workspaceFilter.empty") : tabFiltered ? t("tab.empty") : attention ? t("attention.empty") : colored ? t("colored.empty") : today ? t("today.empty") : archivedOnly ? t("empty.noneArchived") : t("empty.none") }),
					(attention || colored || today || tabFiltered || workspaceFiltered) && (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: WorkspaceBrowser_module_css_default.emptyAction,
						onClick: onShowAll,
						children: t("attention.showAll")
					}),
					archivedOnly && (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: WorkspaceBrowser_module_css_default.emptyAction,
						onClick: onLeaveArchivedOnly,
						children: t("empty.viewOthers")
					})
				]
			});
		}
		/** The scrolling session tree; unmounting drops the sessions subscription and the session watermarks. */
		function SessionTree({ list, useSessionStatus, startSession, getCurrentSession, open, workspaces, ungroupedSessionIds, rowState, onLeaveArchivedOnly, workspaceReady, animationResetKey, usePanelInfo, onRenameRequest, onDeleteRequest, onSessionRenameRequest, renderSlot, insertWorkspaceBefore, nestWorkspaces, groupExpansion, setGroupExpanded, setSessionOrder, home, t, revealSessionId, revealExpandFolders = false, onSessionRevealed, revealFolder, onFolderRevealed, shortcuts, folderTree, folderDraft, setFolderDraft, onFolderDeleteRequest, currentBlankId = null }) {
			const panelActive = usePanelInfo((info) => info.activePanelId !== null);
			const statuses = useSessionStatus((s) => s);
			const current = panelActive ? void 0 : Object.values(list.byId).find((session) => (session.retainedBy.mainView ?? 0) > 0)?.id;
			const [storedWatermarks, setStoredWatermarks] = (0, react.useState)({});
			const [watermarkMotionKey, setWatermarkMotionKey] = (0, react.useState)(0);
			const [drag, setDrag] = (0, react.useState)(null);
			const sessionDropCommitted = (0, react.useRef)(false);
			const [workspaceDrag, setWorkspaceDrag] = (0, react.useState)(null);
			const workspaceDropCommitted = (0, react.useRef)(false);
			const folderSnapshot = useFolderSnapshot(folderTree);
			// Folder rows and loose sessions share one row budget, tracked apart from the
			// shipped watermark store so a value left over from a previous build cannot
			// silently disable truncation.
			const [folderWatermarks, setFolderWatermarks] = (0, react.useState)(readFolderWatermarks);
			const folderWatermark = (key) => {
				const value = folderWatermarks[key];
				return typeof value === "number" && Number.isFinite(value) ? value : SESSION_WATERMARK_BASE;
			};
			const writeFolderWatermark = (key, value) => setFolderWatermarks((current) => {
				const next = {
					...current,
					[key]: value
				};
				try {
					globalThis.localStorage?.setItem(FOLDER_WATERMARK_KEY, JSON.stringify(next));
				} catch {}
				return next;
			});
			const forgetFolderWatermark = (match) => setFolderWatermarks((current) => {
				const next = Object.fromEntries(Object.entries(current).filter(([key]) => !match(key)));
				if (Object.keys(next).length === Object.keys(current).length) return current;
				try {
					globalThis.localStorage?.setItem(FOLDER_WATERMARK_KEY, JSON.stringify(next));
				} catch {}
				return next;
			});
			const [folderDropTarget, setFolderDropTarget] = (0, react.useState)(null);
			const [rowDropHint, setRowDropHint] = (0, react.useState)(null);
			const [folderDrag, setFolderDrag] = (0, react.useState)(null);
			const folderDragCommitted = (0, react.useRef)(false);
			const folderCommitRef = (0, react.useRef)(false);
			const folderReconciled = (0, react.useRef)(false);
			(0, react.useEffect)(() => {
				if (folderReconciled.current || folderSnapshot.phase !== "ready") return;
				folderReconciled.current = true;
				folderTree.run({
					op: "reconcile",
					workspaceIds: workspaces.map((workspace) => workspace.workspaceId).filter((id) => id !== void 0),
					sessionIds: Object.keys(list.byId)
				}).catch((error) => {
					console.warn("folder reconcile rejected:", error);
				});
			}, [folderSnapshot.phase]);
			const nativeDragActive = drag !== null || workspaceDrag !== null;
			useNativeDragAcceptance(nativeDragActive);
			// Folder reordering owns its own forbidden cursor, so it stays out of
			// the document-level acceptance in useNativeDragAcceptance.
			const rowDragActive = nativeDragActive || folderDrag !== null;
			const currentGroup = current === void 0 || !workspaceReady ? void 0 : owningGroupKey(workspaces, current);
			(0, react.useEffect)(() => {
				if (current === void 0 || currentGroup === void 0 || Object.hasOwn(groupExpansion, currentGroup)) return;
				setGroupExpanded(currentGroup, true);
			}, [
				current,
				currentGroup,
				setGroupExpanded,
				groupExpansion
			]);
			const parents = (0, react.useMemo)(() => {
				if (!nestWorkspaces) return /* @__PURE__ */ new Map();
				const keysByPath = new Map(workspaces.map((workspace) => [workspace.path, workspace.workspaceId]));
				const paths = [...keysByPath.keys()];
				return new Map(workspaces.map((workspace) => {
					const path = owningParentFolder(workspace.path, paths);
					return [workspace.workspaceId, path === void 0 ? void 0 : keysByPath.get(path)];
				}));
			}, [nestWorkspaces, workspaces]);
			const currentAncestors = (0, react.useMemo)(() => {
				const keys = /* @__PURE__ */ new Set();
				for (let key = currentGroup === void 0 ? void 0 : parents.get(currentGroup); key !== void 0; key = parents.get(key)) keys.add(key);
				return keys;
			}, [currentGroup, parents]);
			const expandedGroups = (0, react.useMemo)(() => {
				const ancestorKeys = new Set(parents.values());
				return [...workspaces.map((workspace) => workspace.workspaceId), ""].filter((key) => groupExpansion[key] ?? ancestorKeys.has(key));
			}, [
				groupExpansion,
				parents,
				workspaces
			]);
			const displayWorkspaces = (0, react.useMemo)(() => applySessionWorkspaceOverrides(workspaces, folderSnapshot.state), [workspaces, folderSnapshot.state]);
			// A session moved between workspaces for display only has to be located in
			// its destination group, not in the workspace that still owns its cwd.
			const revealGroup = revealSessionId === void 0 || !workspaceReady ? void 0 : owningGroupKey(displayWorkspaces, revealSessionId);
			const groups = (0, react.useMemo)(() => deriveGroups(list, displayWorkspaces, rowState, statuses, {
				expandedGroups,
				ungroupedOrder: ungroupedSessionIds
			}), [
				list,
				displayWorkspaces,
				rowState,
				statuses,
				expandedGroups,
				ungroupedSessionIds
			]);
			(0, react.useEffect)(() => {
				for (let key = revealGroup; key !== void 0; key = parents.get(key)) if (groupExpansion[key] === false || key === revealGroup && groupExpansion[key] !== true) setGroupExpanded(key, true);
			}, [
				groupExpansion,
				parents,
				revealGroup,
				setGroupExpanded
			]);
			const baselines = new Map(groups.map((group) => [group.key, Math.max(SESSION_WATERMARK_BASE, requiredWatermark(group.sessions, current, group.key === revealGroup ? revealSessionId : void 0))]));
			const foldedKeys = new Set(groups.filter((group) => !group.expanded).map((group) => group.key));
			const underFoldedAncestor = (key) => {
				for (let owner = parents.get(key); owner !== void 0; owner = parents.get(owner)) if (foldedKeys.has(owner)) return true;
				return false;
			};
			const requiredWatermarks = new Map([...baselines].filter(([key]) => !underFoldedAncestor(key)));
			const sessionWatermarks = raiseWatermarks(storedWatermarks, requiredWatermarks);
			if (sessionWatermarks !== storedWatermarks) setStoredWatermarks((marks) => raiseWatermarks(marks, requiredWatermarks));
			const dropWatermarks = (drop) => {
				if (!Object.keys(storedWatermarks).some(drop)) return;
				setStoredWatermarks((marks) => Object.fromEntries(Object.entries(marks).filter(([key]) => !drop(key))));
				setWatermarkMotionKey((key) => key + 1);
			};
			const withinGroup = (key, root) => {
				for (let owner = key; owner !== void 0; owner = parents.get(owner)) if (owner === root) return true;
				return false;
			};
			const now = Date.now();
			const commitSessionDrag = (activeDrag, over) => {
				if (sessionDropCommitted.current) return;
				sessionDropCommitted.current = true;
				setDrag(null);
				const group = groups.find((candidate) => candidate.key === activeDrag.accountKey);
				if (group === void 0) return;
				if (over.id === activeDrag.sessionId) return;
				const accountSessionIds = activeDrag.accountKey === "" ? ungroupedSessionIds : workspaces.find((workspace) => workspace.workspaceId === activeDrag.accountKey)?.sessionIds;
				if (accountSessionIds === void 0) return;
				const renderedSessions = watermarkRows(group.sessions, folderWatermark(group.key)).rows;
				const nextOrder = sessionDragOrder(accountSessionIds, renderedSessions, activeDrag, over);
				if (nextOrder !== void 0) setSessionOrder(activeDrag.accountKey, nextOrder);
				// Following the hovered row also means following its container: dropping a
				// Session on a row inside a session folder files it with that row.
				const targetFolderId = folderSnapshot.state?.placement?.sessions?.[over.id] ?? null;
				const sourceFolderId = folderSnapshot.state?.placement?.sessions?.[activeDrag.sessionId] ?? null;
				if (targetFolderId !== sourceFolderId) folderTree.run({
					op: "moveSession",
					sessionId: activeDrag.sessionId,
					sessionFolderId: targetFolderId
				}).catch((error) => {
					console.warn("session folder move rejected:", error);
				});
			};
			const commitWorkspaceDrag = (activeDrag, over) => {
				if (workspaceDropCommitted.current) return;
				workspaceDropCommitted.current = true;
				setWorkspaceDrag(null);
				const owner = parents.get(activeDrag.workspaceId);
				const siblings = workspaces.filter((workspace) => parents.get(workspace.workspaceId) === owner);
				const rowIndex = siblings.findIndex((workspace) => workspace.workspaceId === over.id);
				if (rowIndex === -1) return;
				const anchor = over.half === "before" ? over.id : siblings[rowIndex + 1]?.workspaceId;
				if (anchor === activeDrag.workspaceId) return;
				const sourceIndex = siblings.findIndex((workspace) => workspace.workspaceId === activeDrag.workspaceId);
				const anchorIndex = anchor === void 0 ? siblings.length : siblings.findIndex((workspace) => workspace.workspaceId === anchor);
				if (sourceIndex !== -1 && (anchorIndex === sourceIndex || anchorIndex === sourceIndex + 1)) return;
				insertWorkspaceBefore(activeDrag.workspaceId, anchor).catch((reason) => {
					console.warn("workspace reorder rejected:", reason);
				});
			};
			const childrenByParent = (0, react.useMemo)(() => {
				const rendered = new Set(groups.map((group) => group.key));
				const children = /* @__PURE__ */ new Map();
				for (const group of groups) {
					let parent = parents.get(group.key);
					while (parent !== void 0 && !rendered.has(parent)) parent = parents.get(parent);
					const siblings = children.get(parent);
					if (siblings === void 0) children.set(parent, [group]);
					else siblings.push(group);
				}
				return children;
			}, [groups, parents]);
			const rootGroups = childrenByParent.get(void 0) ?? [];
			const workspaceDropAtListStart = rootGroups[0]?.workspaceId !== void 0 && workspaceDrag?.over?.id === rootGroups[0].workspaceId && workspaceDrag.over.half === "before";
			const rowKeys = groups.length === 0 && (folderSnapshot.state?.folders?.length ?? 0) === 0 ? ["empty"] : [];
			/** One session row; the same element is used at the workspace root and inside a session folder. */
			const renderSessionNode = (node, group, indent = 0, folderDrop) => {
							const sameGroupDrag = drag !== null && drag.accountKey === group.key;
							const compatibleTarget = sameGroupDrag && drag.pinned === node.pinned;
							const normalizeHalf = (half) => node.blank ? "after" : half;
							const dragProps = {
								start: () => {
									sessionDropCommitted.current = false;
									setDrag({
										accountKey: group.key,
										sessionId: node.id,
										pinned: node.pinned,
										over: null
									});
								},
								active: compatibleTarget,
								marker: sameGroupDrag && drag.over?.id === node.id ? drag.over.half : null,
								hover: (half) => {
									/* v8 ignore next -- narrowing guard: Rows gates hover on `active`, which is false while the drag state is null. */
									setDrag((d) => d === null ? d : {
										...d,
										over: {
											id: node.id,
											half: normalizeHalf(half)
										}
									});
								},
								drop: (half) => {
									/* v8 ignore next -- narrowing guard: Rows gates drop on `active`, which is false while the drag state is null. */
									if (drag === null) return;
									commitSessionDrag(drag, {
										id: node.id,
										half: normalizeHalf(half)
									});
								},
								end: () => {
									if (drag?.over !== null && drag?.over !== void 0) commitSessionDrag(drag, drag.over);
									else setDrag(null);
									sessionDropCommitted.current = false;
								}
							};
							return (0, react_jsx_runtime.jsx)(SessionNodeItem, {
								node,
								currentId: current,
								now,
								onOpen: open,
								onRenameRequest: onSessionRenameRequest,
								renderSlot,
								onReveal: node.id === revealSessionId && group.key === revealGroup ? () => {
																		onSessionRevealed(node.id);
								} : void 0,
								drag: dragProps,
								style: { "--dsh-workspace-indent": `${indent}px` },
								folderDrop,
								color: folderState?.sessionColors?.[node.id] ?? null,
								revealed: node.id === revealSessionId && group.key === revealGroup,
								t
							}, node.id);
			};
			const renderGroup = (group, depth, first = false) => {
				const workspaceId = group.workspaceId;
				const children = childrenByParent.get(group.key) ?? [];
				const compatibleDrag = workspaceDrag !== null && parents.get(workspaceDrag.workspaceId) === parents.get(group.key);
				const sourceFolder = workspaceDrag === null ? null : folderOfGroup(workspaceDrag.workspaceId);
				const targetFolder = workspaceId === void 0 ? null : folderOfGroup(group.key);
				const crossFolderDrag = workspaceDrag !== null && workspaceId !== void 0 && workspaceId !== workspaceDrag.workspaceId && sourceFolder !== targetFolder;
				const draggedFolder = folderDrag !== null && folderDrag.kind === "workspace" ? folderById.get(folderDrag.folderId) : void 0;
				const folderLevelCompatible = draggedFolder !== void 0 && workspaceId !== void 0 && (draggedFolder.parentId ?? null) === (folderOfGroup(group.key) ?? null);
				const folderWorkspaceMarker = folderLevelCompatible && folderDrag.over?.id === `workspace:${group.key}` ? folderDrag.over.half : null;
				// Native raises its watermark by *session index*; once folders sit between rows that
				// index no longer matches what is on screen, and clicking a visible row would expand
				// the list. Folder groups therefore start from the plain default and let the row
				// renderer reveal only what is actually hidden.
				const nativeWatermark = sessionFoldersOf(folderState, group.workspaceId).length > 0 ? SESSION_WATERMARK_BASE : requiredWatermarks.get(group.key) ?? SESSION_WATERMARK_BASE;
				const watermark = Math.max(folderWatermark(group.key), nativeWatermark);
				const runningSessions = countRunning(group.allSessions ?? group.sessions ?? []);
				const completedSessions = countCompleted(group.allSessions ?? group.sessions ?? []);
				rowKeys.push(`workspace:${group.key}`);
				const childRows = group.expanded ? children.map((child) => renderGroup(child, depth + 1)) : [];
				const sessionRender = renderSessionRows(group, group.sessions, depth, watermark, currentBlankId);
				const sessionRows = sessionRender.rows;
				const hiddenSessions = sessionRender.hidden;
				const hiddenFolders = sessionRender.hiddenFolders ?? 0;
				const sessionsExpanded = hiddenSessions === 0;
				if (hiddenSessions > 0) rowKeys.push(`overflow:${group.key}`);
				const workspaceMarker = workspaceId !== void 0 && workspaceDrag?.over?.id === workspaceId ? workspaceDrag.over.half : null;
				const sessionDrop = workspaceId === void 0 || drag === null || drag.accountKey !== group.key ? void 0 : {
					active: folderDropTarget === `group:${group.key}`,
					onDragOver: (e) => {
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "move";
						const key = `group:${group.key}`;
						if (folderDropTarget !== key) setFolderDropTarget(key);
					},
					onDragLeave: () => {
						const key = `group:${group.key}`;
						setFolderDropTarget((current) => current === key ? null : current);
					},
					onDrop: (e) => {
						e.preventDefault();
						e.stopPropagation();
						const active = drag;
						const key = `group:${group.key}`;
						setFolderDropTarget((current) => current === key ? null : current);
						setDrag(null);
						sessionDropCommitted.current = true;
						if (active === null) return;
						// Dropping on the workspace row means "put it at the very top of this
						// workspace", above every session folder.
						const firstFolderOrder = sessionFoldersOf(folderState, group.workspaceId).reduce((min, folder) => Math.min(min, folder.order), Number.POSITIVE_INFINITY);
						moveSessionToRoot(active.sessionId, (Number.isFinite(firstFolderOrder) ? firstFolderOrder : NODE_ORDER_BASE) - 250);
					}
				};
				const workspaceDragProps = workspaceId === void 0 ? void 0 : {
					active: workspaceDrag?.workspaceId === workspaceId,
					start: () => {
						workspaceDropCommitted.current = false;
						setWorkspaceDrag({
							workspaceId,
							over: null
						});
					},
					end: () => {
						if (workspaceDrag?.over != null && workspaceDrag.over.cross !== true) commitWorkspaceDrag(workspaceDrag, workspaceDrag.over);
						else setWorkspaceDrag(null);
						workspaceDropCommitted.current = false;
					}
				};
				const hoverWorkspace = workspaceId === void 0 || !compatibleDrag ? void 0 : (half) => {
					setWorkspaceDrag((active) => active === null ? active : {
						...active,
						over: {
							id: workspaceId,
							half
						}
					});
				};
				const dropWorkspace = workspaceId === void 0 || !compatibleDrag ? void 0 : (half) => {
					commitWorkspaceDrag(workspaceDrag, {
						id: workspaceId,
						half
					});
				};
				return (0, react_jsx_runtime.jsxs)("div", {
					style: { "--dsh-workspace-indent": `${depth * 12}px` },
					className: clsx(WorkspaceBrowser_module_css_default.groupSection, first && "dft_listFirst", workspaceMarker === "before" && WorkspaceBrowser_module_css_default.workspaceDropBefore, workspaceMarker === "after" && WorkspaceBrowser_module_css_default.workspaceDropAfter, folderWorkspaceMarker === "before" && WorkspaceBrowser_module_css_default.workspaceDropBefore, folderWorkspaceMarker === "after" && WorkspaceBrowser_module_css_default.workspaceDropAfter),
					onDragOver: (e) => {
						if (workspaceDrag !== null) {
							e.preventDefault();
							if (crossFolderDrag) {
								e.stopPropagation();
								e.dataTransfer.dropEffect = "move";
								const half = workspaceGroupHalf(e);
								if (workspaceDrag.over?.id !== workspaceId || workspaceDrag.over.half !== half || workspaceDrag.over.cross !== true) setWorkspaceDrag({
									...workspaceDrag,
									over: {
										id: workspaceId,
										half,
										cross: true,
										folderId: targetFolder
									}
								});
								return;
							}
							if (hoverWorkspace === void 0 && parents.get(group.key) !== void 0) return;
							e.stopPropagation();
							if (hoverWorkspace === void 0) {
								e.dataTransfer.dropEffect = "none";
								if (workspaceDrag.over !== null) setWorkspaceDrag({
									...workspaceDrag,
									over: null
								});
							} else {
								e.dataTransfer.dropEffect = "move";
								hoverWorkspace(workspaceGroupHalf(e));
							}
							return;
						}
						if (folderDrag === null || folderDrag.kind !== "workspace" || !folderLevelCompatible) return;
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "move";
						const half = workspaceRowHalf(e);
						const overId = `workspace:${group.key}`;
						if (folderDrag.over?.id !== overId || folderDrag.over.half !== half) setFolderDrag({
							...folderDrag,
							over: {
								id: overId,
								half
							}
						});
					},
					onDrop: (e) => {
						if (workspaceDrag !== null) {
							e.preventDefault();
							if (crossFolderDrag) {
								e.stopPropagation();
								commitWorkspaceIntoFolder(workspaceDrag, workspaceId, workspaceGroupHalf(e), targetFolder);
								return;
							}
							if (dropWorkspace === void 0 && parents.get(group.key) !== void 0) return;
							e.stopPropagation();
							if (dropWorkspace === void 0) {
								workspaceDropCommitted.current = true;
								setWorkspaceDrag(null);
							} else dropWorkspace(workspaceGroupHalf(e));
							return;
						}
						if (folderDrag === null || folderDrag.kind !== "workspace" || !folderLevelCompatible) return;
						e.preventDefault();
						e.stopPropagation();
						commitFolderToWorkspace(folderDrag, group.key, workspaceRowHalf(e));
					},
					children: [
						(0, react_jsx_runtime.jsx)(ProjectRowItem, {
							newShortcut: shortcuts.find((row) => row.id === "session.new"),
							group,
							containsCurrentDescendant: currentAncestors.has(group.key),
							home,
							t,
							onToggle: () => {
								if (group.expanded) {
									dropWatermarks((key) => withinGroup(key, group.key));
									// Collapsing a workspace forgets how far it was expanded, so the
									// next open starts folded again instead of dumping every folder.
									forgetFolderWatermark((key) => key === group.key);
								}
								setGroupExpanded(group.key, !group.expanded);
							},
							onCreate: () => {
								if (group.workspaceId !== void 0) {
									setGroupExpanded(group.key, true);
									startSession(group.workspaceId);
								}
							},
							drag: workspaceDragProps,
							sessionDrop,
							onRemoveFolder: workspaceId === void 0 || folderOfGroup(group.key) === null ? void 0 : () => moveWorkspaceTo(workspaceId, null),
							color: workspaceId === void 0 ? null : folderColors?.[workspaceId] ?? null,
							runningSessions,
							completedSessions,
							onColor: workspaceId === void 0 ? void 0 : (next) => {
								folderTree.run({
									op: "setWorkspaceColor",
									workspaceId,
									color: next
								}).catch((error) => {
									console.warn("folder color rejected:", error);
								});
							},
							onCreateSessionFolder: workspaceId === void 0 ? void 0 : () => {
								setFolderDraft({
									mode: "createSession",
									workspaceId,
									value: "",
									error: null
								});
							},
							actions: group.workspaceId === void 0 ? void 0 : {
								rename: () => {
									/* v8 ignore next -- narrowing guard: the actions object exists only for real-workspace groups. */
									if (group.workspaceId !== void 0) onRenameRequest(group.workspaceId, group.label);
								},
								delete: () => {
									/* v8 ignore next -- narrowing guard: the actions object exists only for real-workspace groups. */
									if (group.workspaceId !== void 0) onDeleteRequest(group.workspaceId, group.label);
								}
							}
						}),
						childRows.length > 0 && (0, react_jsx_runtime.jsx)("div", {
							role: "group",
							children: childRows
						}),
						sessionRows,
						group.expanded && (hiddenSessions > 0 || watermark > SESSION_WATERMARK_BASE) && (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: WorkspaceBrowser_module_css_default.sessionOverflowButton,
							"data-row-key": `overflow:${group.key}`,
							"aria-expanded": hiddenSessions === 0,
							onClick: () => {
								// Collapse only makes sense once something was expanded; a group
								// that never overflowed keeps the button hidden entirely.
								if (hiddenSessions === 0) {
									forgetFolderWatermark((key) => key === group.key);
									return;
								}
								// One click reveals everything below the fold. `Infinity` would
								// serialize to `null` in localStorage, so use a plain large number.
								writeFolderWatermark(group.key, Number.MAX_SAFE_INTEGER);
								setWatermarkMotionKey((key) => key + 1);
							},
							children: hiddenSessions === 0 ? t("sessions.collapse") : hiddenFolders > 0 ? t("folders.expand", { n: hiddenSessions }) : t("sessions.expand", { n: hiddenSessions })
						})
					]
				}, group.key);
			};
			//#region dsh-folder-tree rendering
			const folderState = folderSnapshot.state;
			/**
			* A session that starts running turns palette-green the moment the run
			* begins — i.e. as soon as the user sends a prompt — so an unanswered
			* thread stands out in the sidebar without waiting for it to finish.
			* One batch write per pass. Sessions already coloured are left alone,
			* and an id is only painted once per run, so clearing a colour sticks
			* until that session is prompted again.
			*/
			sessionColorApi.get = (sessionId) => folderState?.sessionColors?.[sessionId] ?? null;
			sessionColorApi.run = (sessionId, color) => {
				folderTree.run({
					op: "setSessionColor",
					sessionId,
					color
				}).catch((err) => {
					console.warn("[dsh-folder-tree] setSessionColor failed", err);
				});
			};
			const folderById = (0, react.useMemo)(() => new Map((folderState?.folders ?? []).map((folder) => [folder.id, folder])), [folderState]);
			const sessionFolderById = (0, react.useMemo)(() => new Map((folderState?.sessionFolders ?? []).map((folder) => [folder.id, folder])), [folderState]);
			/**
			* A search jump can land on a conversation that lives inside collapsed
			* folders, and a folded row is not in the DOM at all — `scrollIntoView`
			* would have nothing to scroll to. Open every collapsed ancestor once per
			* reveal and persist the write (`collapsed: false`) like a manual expand;
			* the per-reveal guard leaves a later manual collapse collapsed.
			*/
			const revealExpanded = (0, react.useRef)(void 0);
			(0, react.useEffect)(() => {
				if (revealSessionId === void 0) {
					revealExpanded.current = void 0;
					return;
				}
				if (!workspaceReady || folderState === null) return;
				if (revealExpanded.current === revealSessionId) return;
				revealExpanded.current = revealSessionId;
				const collapsed = [];
				const seen = new Set();
				const collect = (folderId, folders) => {
					for (let id = folderId; id !== null && id !== void 0 && !seen.has(id);) {
						seen.add(id);
						const folder = folders.get(id);
						if (folder === void 0) return;
						if (folder.collapsed === true) collapsed.push(folder);
						id = folder.parentId ?? null;
					}
				};
				collect(folderState.placement?.sessions?.[revealSessionId] ?? null, sessionFolderById);
				// Workspace folders live on the root workspace only; a nested workspace
				// inherits the folder of its nearest placed ancestor.
				for (let key = revealGroup; key !== void 0; key = parents.get(key)) collect(folderState.placement?.workspaces?.[key] ?? null, folderById);
				let chain = Promise.resolve();
				for (const folder of collapsed) {
					const op = sessionFolderById.has(folder.id) ? {
						op: "setSessionFolderCollapsed",
						id: folder.id,
						collapsed: false
					} : {
						op: "setFolderCollapsed",
						id: folder.id,
						collapsed: false
					};
					chain = chain.then(() => folderTree.run(op)).catch((error) => {
						console.warn("[dsh-folder-tree] reveal expand failed", error);
					});
				}
				if (revealExpandFolders && revealGroup !== void 0) writeFolderWatermark(revealGroup, Math.max(folderWatermark(revealGroup), SESSION_WATERMARK_BASE + 100));
			}, [revealSessionId, workspaceReady, folderState, revealGroup, parents, folderById, sessionFolderById, folderTree]);
			/**
			* A folder result is a navigation target: expand every collapsed ancestor,
			* open its workspace when it is a session folder, then scroll the row into
			* view once React has committed the new tree.
			*/
			const revealFolderRef = (0, react.useRef)(void 0);
			(0, react.useEffect)(() => {
				if (revealFolder === void 0) {
					revealFolderRef.current = void 0;
					return;
				}
				if (!workspaceReady || folderState === null) return;
				const isSession = revealFolder.kind === "session";
				const key = `${revealFolder.kind}:${revealFolder.id}`;
				if (revealFolderRef.current === key) return;
				revealFolderRef.current = key;
				const folder = isSession ? sessionFolderById.get(revealFolder.id) : folderById.get(revealFolder.id);
				if (folder === void 0) {
					onFolderRevealed();
					return;
				}
				const collapsed = [];
				const seenFolders = new Set();
				const collect = (id, folders) => {
					for (let current = id; current !== null && current !== void 0 && !seenFolders.has(current);) {
						seenFolders.add(current);
						const candidate = folders.get(current);
						if (candidate === void 0) return;
						if (candidate.collapsed === true) collapsed.push(candidate);
						current = candidate.parentId ?? null;
					}
				};
				if (isSession) {
					const workspaceId = folder.workspaceId;
					for (let groupKey = workspaceId; groupKey !== void 0; groupKey = parents.get(groupKey)) {
						if (groupExpansion[groupKey] === false || groupKey === workspaceId && groupExpansion[groupKey] !== true) setGroupExpanded(groupKey, true);
					}
					collect(folderState.placement?.workspaces?.[workspaceId] ?? null, folderById);
					collect(folder.id, sessionFolderById);
				} else collect(folder.id, folderById);
				let chain = Promise.resolve();
				for (const candidate of collapsed) {
					const op = isSession ? {
						op: "setSessionFolderCollapsed",
						id: candidate.id,
						collapsed: false
					} : {
						op: "setFolderCollapsed",
						id: candidate.id,
						collapsed: false
					};
					chain = chain.then(() => folderTree.run(op)).catch((error) => {
						console.warn("[dsh-folder-tree] reveal folder failed", error);
					});
				}
				chain.then(() => {
					const selector = `[data-row-key="${isSession ? "sessionFolder" : "folder"}:${folder.id}"]`;
					const scroll = (attempt) => {
						const row = document.querySelector(selector);
						if (row !== null) {
							row.scrollIntoView({ block: "center" });
							// Keep revealFolder set: it is the row-budget lift that keeps
							// the target mounted. Clearing it here would hide the row again.
							return;
						}
						if (attempt >= 30) {
							onFolderRevealed();
							return;
						}
						window.requestAnimationFrame(() => {
							scroll(attempt + 1);
						});
					};
					window.requestAnimationFrame(() => {
						scroll(0);
					});
				});
			}, [
				revealFolder,
				workspaceReady,
				folderState,
				folderById,
				sessionFolderById,
				groupExpansion,
				parents,
				setGroupExpanded,
				folderTree,
				onFolderRevealed
			]);
			const folderColors = folderState?.workspaceColors;
			const folderOfGroup = (key) => {
				if (key === "") return null;
				const placed = folderState?.placement?.workspaces?.[key];
				return placed === void 0 || placed === null || !folderById.has(placed) ? null : placed;
			};
			const runningByGroup = (0, react.useMemo)(() => new Map(groups.map((group) => [group.key, countRunning(group.allSessions ?? [])])), [groups]);
			const completedByGroup = (0, react.useMemo)(() => new Map(groups.map((group) => [group.key, countCompleted(group.allSessions ?? [])])), [groups]);
			const completedByFolder = (0, react.useMemo)(() => {
				const map = new Map();
				for (const [key, count] of completedByGroup) {
					if (count === 0) continue;
					let id = folderOfGroup(key);
					while (id !== null && id !== void 0) {
						map.set(id, (map.get(id) ?? 0) + count);
						const parent = folderById.get(id)?.parentId ?? null;
						id = parent;
					}
				}
				return map;
			}, [completedByGroup, folderState]);
			const runningByFolder = (0, react.useMemo)(() => {
				const map = new Map();
				for (const [key, count] of runningByGroup) {
					if (count === 0) continue;
					let id = folderOfGroup(key);
					while (id !== null && id !== void 0) {
						map.set(id, (map.get(id) ?? 0) + count);
						const parent = folderById.get(id)?.parentId ?? null;
						id = parent;
					}
				}
				return map;
			}, [runningByGroup, folderState]);
			const folderMembers = (0, react.useMemo)(() => {
				const map = new Map();
				for (const group of rootGroups) {
					const placed = folderOfGroup(group.key);
					if (placed === null) continue;
					const list = map.get(placed);
					if (list === void 0) map.set(placed, [group]);
					else list.push(group);
				}
				return map;
			}, [rootGroups, folderState]);
			const moveWorkspaceTo = (workspaceId, folderId) => {
				folderTree.run({
					op: "moveWorkspace",
					workspaceId,
					folderId
				}).catch((error) => {
					console.warn("folder move rejected:", error);
				});
			};
			/**
			* Drops a workspace at a concrete position inside a folder: the placement
			* change and the host-side order change must land together, otherwise the
			* workspace jumps to the end of the folder.
			*/
			const commitWorkspaceIntoFolder = (activeDrag, targetId, half, folderId) => {
				if (workspaceDropCommitted.current) return;
				workspaceDropCommitted.current = true;
				setWorkspaceDrag(null);
				const members = (folderId === null ? rootGroups.filter((group) => group.workspaceId !== void 0 && folderOfGroup(group.key) === null) : folderMembers.get(folderId) ?? []).filter((group) => group.workspaceId !== void 0);
				const index = members.findIndex((group) => group.workspaceId === targetId);
				if (index === -1) return;
				const anchor = half === "before" ? targetId : members.slice(index + 1).find((group) => group.workspaceId !== void 0)?.workspaceId;
				folderTree.run({
					op: "moveWorkspace",
					workspaceId: activeDrag.workspaceId,
					folderId
				}).then(() => insertWorkspaceBefore(activeDrag.workspaceId, anchor)).catch((error) => {
					console.warn("workspace placement rejected:", error);
				});
			};
			// Workspaces and sessions are ordered by the host; folders use a band
			// above that order so a folder can be dragged past a workspace row
			// without duplicating the host's own ordering in this store.
			const NODE_ORDER_BASE = 1000000;
			const NODE_ORDER_STEP = 1000;
			/**
			* A folder drag only reorders siblings: the drop anchor must share the
			* dragged folder's parent, so a folder can never be nested into another
			* one (three levels) or pulled out of its level by accident.
			*/
			const commitFolderDrag = (activeDrag, over) => {
				if (folderDragCommitted.current) return;
				folderDragCommitted.current = true;
				setFolderDrag(null);
				if (activeDrag === null || over === null || over.half === null) return;
				const session = activeDrag.kind === "session";
				const dragged = session ? sessionFolderById.get(activeDrag.folderId) : folderById.get(activeDrag.folderId);
				const target = session ? sessionFolderById.get(over.id) : folderById.get(over.id);
				if (dragged === void 0 || target === void 0) return;
				const sameLevel = session ? target.workspaceId === dragged.workspaceId && (target.parentId ?? null) === (dragged.parentId ?? null) : (target.parentId ?? null) === (dragged.parentId ?? null);
				if (!sameLevel) return;
				const siblings = (session ? sessionFoldersOf(folderState, dragged.workspaceId).filter((folder) => (folder.parentId ?? null) === (dragged.parentId ?? null)) : folderChildren(folderState, dragged.parentId ?? null)).filter((folder) => folder.id !== dragged.id);
				const index = siblings.findIndex((folder) => folder.id === target.id);
				if (index === -1) return;
				const beforeId = over.half === "before" ? target.id : siblings[index + 1]?.id ?? null;
				folderTree.run({
					op: "reorderFolder",
					scope: session ? "session" : "workspace",
					id: dragged.id,
					beforeId
				}).catch((error) => {
					console.warn("folder reorder rejected:", error);
				});
			};
			/**
			* Dropping a folder above/below a workspace in the same container: the
			* folder's order is written past the host's workspace band, so the two
			* can share one visual list without this store owning workspace order.
			*/
			const commitFolderToWorkspace = (activeDrag, groupKey, half) => {
				if (folderDragCommitted.current) return;
				folderDragCommitted.current = true;
				setFolderDrag(null);
				if (activeDrag === null) return;
				const dragged = folderById.get(activeDrag.folderId);
				if (dragged === void 0) return;
				const level = dragged.parentId ?? null;
				const peers = level === null ? rootGroups.filter((group) => group.key !== "" && folderOfGroup(group.key) === null) : (folderMembers.get(level) ?? []);
				const index = peers.findIndex((group) => group.key === groupKey);
				if (index === -1) return;
				const order = NODE_ORDER_BASE + (index + (half === "after" ? 0.5 : -0.5)) * NODE_ORDER_STEP;
				folderTree.run({
					op: "placeFolder",
					id: dragged.id,
					order
				}).catch((error) => {
					console.warn("folder placement rejected:", error);
				});
			};
			/** Dropping a session folder above/below one of its loose sibling sessions. */
			const commitSessionFolderToSession = (activeDrag, sessionId, half) => {
				if (folderDragCommitted.current) return;
				folderDragCommitted.current = true;
				setFolderDrag(null);
				if (activeDrag === null) return;
				const dragged = sessionFolderById.get(activeDrag.folderId);
				const group = groups.find((candidate) => candidate.key === activeDrag.workspaceId);
				if (dragged === void 0 || group === void 0) return;
				const parentId = dragged.parentId ?? null;
				// A folder interleaves with the sessions of its own container: loose
				// sessions at the workspace root, or the sessions filed directly in
				// the parent folder of a child folder.
				const peers = group.sessions.filter((session) => {
					const placed = folderState?.placement?.sessions?.[session.id];
					if (parentId === null) return placed === void 0 || placed === null;
					if (placed === void 0 || placed === null) return false;
					const folder = sessionFolderById.get(placed);
					return folder !== void 0 && (folder.parentId ?? null) === parentId;
				});
				const index = peers.findIndex((session) => session.id === sessionId);
				if (index === -1) return;
				const order = NODE_ORDER_BASE + (index + (half === "after" ? 0.5 : -0.5)) * NODE_ORDER_STEP;
				folderTree.run({
					op: "placeFolder",
					scope: "session",
					id: dragged.id,
					order
				}).catch((error) => {
					console.warn("session folder placement rejected:", error);
				});
			};
			/** Move a folder to the end of its own sibling level. */
			const moveFolderToEnd = (kind, folderId) => {
				const folder = kind === "session" ? sessionFolderById.get(folderId) : folderById.get(folderId);
				if (folder === void 0) return;
				let maxOrder = 0;
				if (kind === "session") {
					for (const sibling of sessionFoldersOf(folderState, folder.workspaceId)) {
						if ((sibling.parentId ?? null) !== (folder.parentId ?? null)) continue;
						maxOrder = Math.max(maxOrder, sibling.order);
					}
					if ((folder.parentId ?? null) === null) {
						const group = groups.find((candidate) => candidate.key === folder.workspaceId);
						for (const session of group?.sessions ?? []) {
							const placed = folderState?.placement?.sessions?.[session.id];
							if (placed !== void 0 && placed !== null) continue;
							const order = folderState?.sessionRootOrder?.[session.id];
							maxOrder = Math.max(maxOrder, Number.isFinite(order) ? order : NODE_ORDER_BASE);
						}
					}
				} else {
					for (const sibling of folderChildren(folderState, folder.parentId ?? null)) maxOrder = Math.max(maxOrder, sibling.order);
					const peerGroups = (folder.parentId ?? null) === null ? rootGroups.filter((group) => group.key !== "" && folderOfGroup(group.key) === null) : folderMembers.get(folder.parentId) ?? [];
					peerGroups.forEach((_group, index) => {
						maxOrder = Math.max(maxOrder, NODE_ORDER_BASE + index * NODE_ORDER_STEP);
					});
				}
				folderTree.run({
					op: "placeFolder",
					scope: kind === "session" ? "session" : "workspace",
					id: folderId,
					order: maxOrder + NODE_ORDER_STEP
				}).catch((error) => {
					console.warn("folder move to end rejected:", error);
				});
			};
			/** Half of the workspace row itself, even when the group also holds sessions. */
			const workspaceRowHalf = (e) => {
				const row = e.currentTarget.querySelector("[data-row-key^=\"workspace:\"]");
				const rect = (row ?? e.currentTarget).getBoundingClientRect();
				return e.clientY < rect.top + rect.height / 2 ? "before" : "after";
			};
			/** The drop surface of one folder row: workspace filing or folder reordering. */
			const folderRowDrop = (folder) => {
				if (drag !== null) return {
					active: folderDropTarget === folder.id,
					onDragOver: (e) => {
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "move";
						if (folderDropTarget !== folder.id) setFolderDropTarget(folder.id);
					},
					onDragLeave: (e) => {
						if (leavesRow(e)) return;
						setFolderDropTarget((current) => current === folder.id ? null : current);
					},
					onDrop: (e) => {
						e.preventDefault();
						e.stopPropagation();
						const active = drag;
						const ratio = (e.clientY - e.currentTarget.getBoundingClientRect().top) / (e.currentTarget.getBoundingClientRect().height || 1);
						setFolderDropTarget(null);
						setDrag(null);
						sessionDropCommitted.current = true;
						if (active !== null) moveSessionToRoot(active.sessionId, ratio < 0.5 ? folder.order - 250 : folder.order + 250);
					}
				};
				if (workspaceDrag !== null) return {
					active: folderDropTarget === folder.id,
					onDragOver: (e) => {
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "move";
						if (folderDropTarget !== folder.id) setFolderDropTarget(folder.id);
					},
					onDragLeave: (e) => {
						if (leavesRow(e)) return;
						setFolderDropTarget((current) => current === folder.id ? null : current);
					},
					onDrop: (e) => {
						e.preventDefault();
						e.stopPropagation();
						const active = workspaceDrag;
						setFolderDropTarget(null);
						setWorkspaceDrag(null);
						workspaceDropCommitted.current = true;
						if (active !== null) moveWorkspaceTo(active.workspaceId, folder.id);
					}
				};
				if (folderDrag !== null && folderDrag.kind === "session") return {
					invalid: folderDrag.over?.id === folder.id,
					onDragOver: (e) => {
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "none";
						if (folderDrag.over?.id !== folder.id) setFolderDrag({
							...folderDrag,
							over: {
								id: folder.id,
								half: null
							}
						});
					},
					onDragLeave: (e) => {
						if (leavesRow(e)) return;
						setFolderDrag((current) => current === null || current.over?.id !== folder.id ? current : {
							...current,
							over: null
						});
					},
					onDrop: (e) => {
						e.preventDefault();
						e.stopPropagation();
						folderDragCommitted.current = true;
						setFolderDrag(null);
					}
				};
				if (folderDrag === null || folderDrag.kind !== "workspace" || folder.id === folderDrag.folderId) return void 0;
				const dragged = folderById.get(folderDrag.folderId);
				const sameLevel = dragged !== void 0 && (dragged.parentId ?? null) === (folder.parentId ?? null);
				if (!sameLevel) return {
					invalid: folderDrag.over?.id === folder.id,
					onDragOver: (e) => {
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "none";
						if (folderDrag.over?.id !== folder.id) setFolderDrag({
							...folderDrag,
							over: {
								id: folder.id,
								half: null
							}
						});
					},
					onDragLeave: (e) => {
						if (leavesRow(e)) return;
						setFolderDrag((current) => current === null || current.over?.id !== folder.id ? current : {
							...current,
							over: null
						});
					},
					onDrop: (e) => {
						e.preventDefault();
						e.stopPropagation();
						folderDragCommitted.current = true;
						setFolderDrag(null);
					}
				};
				return {
					onDragOver: (e) => {
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "move";
						const half = rowHalf(e);
						if (folderDrag.over?.id !== folder.id || folderDrag.over.half !== half) setFolderDrag({
							...folderDrag,
							over: {
								id: folder.id,
								half
							}
						});
					},
					onDragLeave: (e) => {
						if (leavesRow(e)) return;
						setFolderDrag((current) => current === null || current.over?.id !== folder.id ? current : {
							...current,
							over: null
						});
					},
					onDrop: (e) => {
						e.preventDefault();
						e.stopPropagation();
						commitFolderDrag(folderDrag, {
							id: folder.id,
							half: rowHalf(e)
						});
					}
				};
			};
			// A session folder's New Session button opens a draft in the owning workspace
			// and files whichever Session the main view ends up showing into that folder.
			// Only the session we just opened is ever moved, so a stale `blank` flag can
			// never drag an existing conversation into a folder.
			const startSessionInFolder = (group, folderId) => {
				if (group.workspaceId === void 0) return;
				setGroupExpanded(group.key, true);
				const place = (sessionId) => {
					const placed = folderSnapshot.state?.placement?.sessions?.[sessionId] ?? null;
					if (placed === folderId) return;
					folderTree.run({
						op: "moveSession",
						sessionId,
						sessionFolderId: folderId
					}).catch((error) => {
						console.warn("session folder new session rejected:", error);
					});
				};
				const before = getCurrentSession();
				startSession(group.workspaceId);
				const startedAt = Date.now();
				const settle = () => {
					const current = getCurrentSession();
					const unchangedBlank = current !== null && current === before && list.byId?.[current]?.blank === true;
					const changed = current !== null && current !== before;
					if (changed || (unchangedBlank && Date.now() - startedAt > 1200)) {
						place(current);
						return;
					}
					if (Date.now() - startedAt > 4000) {
						console.warn("session folder new session: no session appeared");
						return;
					}
					setTimeout(settle, 120);
				};
				setTimeout(settle, 120);
			};
			const commitFolderDraft = (draft) => {
				if (folderCommitRef.current) return;
				const name = draft.value.trim();
				if (name === "") {
					setFolderDraft({
						...draft,
						error: t("folder.emptyName")
					});
					return;
				}
				folderCommitRef.current = true;
				const operation = draft.mode === "rename" ? {
					op: "renameFolder",
					id: draft.folderId,
					name
				} : draft.mode === "renameSession" ? {
					op: "renameSessionFolder",
					id: draft.folderId,
					name
				} : draft.mode === "createSession" ? {
					op: "createSessionFolder",
					workspaceId: draft.workspaceId,
					parentId: draft.parentId ?? null,
					name
				} : {
					op: "createFolder",
					name,
					parentId: draft.parentId ?? null
				};
				folderTree.run(operation).then(() => {
					setFolderDraft(null);
				}).catch((error) => {
					setFolderDraft({
						...draft,
						error: folderErrorMessage(error, t)
					});
				}).finally(() => {
					folderCommitRef.current = false;
				});
			};
			const renderDraftRow = (depth) => (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsxs)("div", {
				className: clsx(Rows_module_css_default.projectRow, "dft_draftRow"),
				"data-row-key": "folder:draft",
				style: { "--dsh-workspace-indent": `${depth * 12}px` },
				children: [(0, react_jsx_runtime.jsx)("span", {
					className: Rows_module_css_default.slot
				}), (0, react_jsx_runtime.jsx)(FolderNameEditor, {
					value: folderDraft.value,
					placeholder: t("folder.name.placeholder"),
					onChange: (value) => {
						setFolderDraft({
							...folderDraft,
							value,
							error: null
						});
					},
					onCommit: () => {
						commitFolderDraft(folderDraft);
					},
					onCancel: () => {
						setFolderDraft(null);
					},
					onBlur: () => {
						if (folderDraft.value.trim() === "") {
							setFolderDraft(null);
							return;
						}
						commitFolderDraft(folderDraft);
					}
				}), (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: "dft_nameCancel",
					title: t("folder.cancel"),
					"aria-label": t("folder.cancel"),
					onMouseDown: (e) => e.preventDefault(),
					onClick: (e) => {
						e.stopPropagation();
						setFolderDraft(null);
					},
					children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCloseFillRegular, {})
				})]
			}, "folder:draft"), folderDraft.error !== null && (0, react_jsx_runtime.jsx)("div", {
				className: "dft_nameError",
				role: "alert",
				style: { "--dsh-workspace-indent": `${depth * 12}px` },
				children: folderDraft.error
			})] });
			const renderFolder = (folder, depth, first = false) => {
				const expanded = folder.collapsed !== true;
				const children = folderChildren(folderState, folder.id);
				const members = folderMembers.get(folder.id) ?? [];
				const count = folderWorkspaceCount(folderState, folder.id);
				rowKeys.push(`folder:${folder.id}`);
				const renaming = folderDraft?.mode === "rename" && folderDraft.folderId === folder.id;
				const childRows = [];
				if (expanded) {
					if (folderDraft?.mode === "create" && folderDraft.parentId === folder.id) childRows.push(renderDraftRow(depth + 1));
					const nodes = [...children.map((child) => ({
						kind: "folder",
						key: child.order,
						folder: child
					})), ...members.map((group, index) => ({
						kind: "workspace",
						key: NODE_ORDER_BASE + index * NODE_ORDER_STEP,
						group
					}))].sort((a, b) => a.key - b.key || (a.kind === "folder" ? -1 : 1));
					for (const node of nodes) childRows.push(node.kind === "folder" ? renderFolder(node.folder, depth + 1) : renderGroup(node.group, depth + 1));
				}
				const drop = folderRowDrop(folder);
				const folderMarker = folderDrag?.kind === "workspace" && folderDrag.over?.id === folder.id ? folderDrag.over.half : null;
				return (0, react_jsx_runtime.jsxs)("div", {
					style: { "--dsh-workspace-indent": `${depth * 12}px` },
					className: clsx(WorkspaceBrowser_module_css_default.groupSection, "dft_folderSection", first && "dft_listFirst", folderMarker === "before" && WorkspaceBrowser_module_css_default.workspaceDropBefore, folderMarker === "after" && WorkspaceBrowser_module_css_default.workspaceDropAfter),
					children: [renaming ? renderDraftRow(depth) : (0, react_jsx_runtime.jsx)(FolderRowItem, {
						folder,
						depth,
						expanded,
						revealed: revealFolder?.kind === "workspace" && revealFolder.id === folder.id,
						count,
						running: runningByFolder.get(folder.id) ?? 0,
						completed: completedByFolder.get(folder.id) ?? 0,
						drag: {
							active: folderDrag?.kind === "workspace" && folderDrag.folderId === folder.id,
							start: () => {
								folderDragCommitted.current = false;
								setFolderDrag({
									kind: "workspace",
									folderId: folder.id,
									over: null
								});
							},
							end: () => {
								// A drop commits; ending without one (Escape, release outside)
								// cancels instead of applying the last hovered marker.
								setFolderDrag(null);
								folderDragCommitted.current = false;
							}
						},
						onToggle: () => {
							folderTree.run({
								op: "setFolderCollapsed",
								id: folder.id,
								collapsed: expanded
							}).catch((error) => {
								console.warn("folder collapse rejected:", error);
							});
						},
						onRename: () => {
							setFolderDraft({
								mode: "rename",
								folderId: folder.id,
								parentId: folder.parentId ?? null,
								value: folder.name,
								error: null
							});
						},
						onColor: (color) => {
							folderTree.run({
								op: "setFolderColor",
								id: folder.id,
								color
							}).catch((error) => {
								console.warn("folder color rejected:", error);
							});
						},
												onMoveToEnd: () => moveFolderToEnd("workspace", folder.id),
onNewChild: () => {
							if (depth < 1) setFolderDraft({
								mode: "create",
								parentId: folder.id,
								value: "",
								error: null
							});
						},
						onDelete: () => {
							onFolderDeleteRequest({
								folder,
								folders: children.length,
								workspaces: count
							});
						},
						canNest: depth < 1,
						drop,
						t
					}), childRows.length > 0 && (0, react_jsx_runtime.jsx)("div", {
						role: "group",
						children: childRows
					})]
				}, folder.id);
			};
			const moveSessionToRoot = (sessionId, order) => folderTree.run({
				op: "moveSession",
				sessionId,
				sessionFolderId: null,
				rootOrder: order
			}).catch((error) => {
				console.warn("session root move rejected:", error);
			});
			const moveSessionTo = (sessionId, sessionFolderId) => {
				folderTree.run({
					op: "moveSession",
					sessionId,
					sessionFolderId
				}).catch((error) => {
					console.warn("session folder move rejected:", error);
				});
			};
			const renderSessionDraftRow = (depth, folder) => {
				if (folderDraft === null) return null;
				const draft = folderDraft;
				return (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, {
					children: [(0, react_jsx_runtime.jsxs)("div", {
						className: clsx(Rows_module_css_default.projectRow, "dft_draftRow"),
						style: { "--dsh-workspace-indent": `${depth * 12}px` },
						"data-row-key": "sessionFolder:draft",
						children: [(0, react_jsx_runtime.jsx)("span", {
							className: Rows_module_css_default.slot
						}), (0, react_jsx_runtime.jsx)(FolderNameEditor, {
							value: draft.value,
							placeholder: t("folder.name.placeholder"),
							onChange: (value) => {
								setFolderDraft({
									...draft,
									value,
									error: null
								});
							},
							onCommit: () => {
								commitFolderDraft(draft);
							},
							onCancel: () => {
								setFolderDraft(null);
							},
							onBlur: () => {
								if (draft.value.trim() === "") {
									setFolderDraft(null);
									return;
								}
								commitFolderDraft(draft);
							}
						}), (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "dft_nameCancel",
							title: t("folder.cancel"),
							"aria-label": t("folder.cancel"),
							onMouseDown: (e) => e.preventDefault(),
							onClick: (e) => {
								e.stopPropagation();
								setFolderDraft(null);
							},
							children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCloseFillRegular, {})
						})]
					}, `sessionFolder:draft:${folder?.id ?? draft.workspaceId}`), draft.error !== null && (0, react_jsx_runtime.jsx)("div", {
						className: "dft_nameError",
						role: "alert",
						style: { "--dsh-workspace-indent": `${depth * 12}px` },
						children: draft.error
					})]
				});
			};
			/** Reorder session folders among their siblings inside one workspace. */
			const commitSessionFolderIntoFolder = (activeDrag, parentId) => {
				if (folderDragCommitted.current) return;
				folderDragCommitted.current = true;
				setFolderDrag(null);
				folderTree.run({
					op: "moveSessionFolder",
					id: activeDrag.folderId,
					parentId
				}).then(() => folderTree.run({
					op: "setSessionFolderCollapsed",
					id: parentId,
					collapsed: false
				})).catch((error) => {
					console.warn("session folder nest rejected:", error);
				});
			};
			const sessionFolderReorderDrop = (folder) => {
				if (folderDrag !== null && folderDrag.kind === "workspace") return {
					invalid: folderDrag.over?.id === folder.id,
					onDragOver: (e) => {
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "none";
						if (folderDrag.over?.id !== folder.id) setFolderDrag({
							...folderDrag,
							over: {
								id: folder.id,
								half: null
							}
						});
					},
					onDragLeave: (e) => {
						if (leavesRow(e)) return;
						setFolderDrag((current) => current === null || current.over?.id !== folder.id ? current : {
							...current,
							over: null
						});
					},
					onDrop: (e) => {
						e.preventDefault();
						e.stopPropagation();
						folderDragCommitted.current = true;
						setFolderDrag(null);
					}
				};
				if (folderDrag === null || folderDrag.kind !== "session" || folderDrag.folderId === folder.id) return void 0;
				const dragged = sessionFolderById.get(folderDrag.folderId);
				if (dragged === void 0 || dragged.workspaceId !== folder.workspaceId) return void 0;
				if ((dragged.parentId ?? null) !== (folder.parentId ?? null)) return void 0;
				// Only a top-level folder that owns no children can be nested into
				// another top-level folder; everything else stays a sibling reorder.
				const draggedHasChildren = (folderState?.sessionFolders ?? []).some((candidate) => (candidate.parentId ?? null) === dragged.id);
				const canNestInside = (folder.parentId ?? null) === null && !draggedHasChildren;
				const dropZone = (e) => {
					const rect = e.currentTarget.getBoundingClientRect();
					const ratio = (e.clientY - rect.top) / Math.max(rect.height, 1);
					return canNestInside && ratio > 0.3 && ratio < 0.7 ? "inside" : rowHalf(e);
				};
				return {
					active: folderDrag.over?.id === folder.id && folderDrag.over.half === "inside",
					onDragOver: (e) => {
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "move";
						const half = dropZone(e);
						if (folderDrag.over?.id !== folder.id || folderDrag.over.half !== half) setFolderDrag({
							...folderDrag,
							over: {
								id: folder.id,
								half
							}
						});
					},
					onDragLeave: (e) => {
						if (leavesRow(e)) return;
						setFolderDrag((current) => current === null || current.over?.id !== folder.id ? current : {
							...current,
							over: null
						});
					},
					onDrop: (e) => {
						e.preventDefault();
						e.stopPropagation();
						const half = dropZone(e);
						if (half === "inside") {
							commitSessionFolderIntoFolder(folderDrag, folder.id);
							return;
						}
						commitFolderDrag(folderDrag, {
							id: folder.id,
							half
						});
					}
				};
			};
			const renderSessionRows = (group, nodes, depth, watermark, currentBlankId) => {
				if (!group.expanded) return {
					rows: [],
					hidden: 0
				};
				const workspaceId = group.workspaceId;
				const sessionRow = (node, levelParentId = null, indent = (depth + 1) * 12) => {
					rowKeys.push(`session:${node.id}`);
					const draggedFolder = folderDrag === null ? void 0 : sessionFolderById.get(folderDrag.folderId);
					const folderDrop = folderDrag?.kind === "session" && folderDrag.workspaceId === workspaceId && (draggedFolder?.parentId ?? null) === levelParentId ? {
						marker: folderDrag.over?.id === `session:${node.id}` ? folderDrag.over.half : null,
						onDragOver: (e) => {
							e.preventDefault();
							e.stopPropagation();
							e.dataTransfer.dropEffect = "move";
							const half = rowHalf(e);
							if (folderDrag.over?.id !== `session:${node.id}` || folderDrag.over.half !== half) setFolderDrag({
								...folderDrag,
								over: {
									id: `session:${node.id}`,
									half
								}
							});
						},
						onDragLeave: (e) => {
							if (leavesRow(e)) return;
							setFolderDrag((current) => current?.over?.id === `session:${node.id}` ? {
								...current,
								over: null
							} : current);
						},
						onDrop: (e) => {
							e.preventDefault();
							e.stopPropagation();
							commitSessionFolderToSession(folderDrag, node.id, rowHalf(e));
						}
					} : void 0;
					return renderSessionNode(node, group, indent, folderDrop);
				};
				if (workspaceId === void 0) {
					const shown = watermarkRows(nodes, watermark);
					return {
						rows: shown.rows.map((node) => sessionRow(node)),
						hidden: shown.hiddenCount
					};
				}
				const allFolders = sessionFoldersOf(folderState, workspaceId);
				const topFolders = allFolders.filter((folder) => (folder.parentId ?? null) === null);
				const rows = [];
				if (folderDraft?.mode === "createSession" && folderDraft.workspaceId === workspaceId && (folderDraft.parentId ?? null) === null) rows.push(renderSessionDraftRow(depth + 1));
				if (topFolders.length === 0) {
					const shown = watermarkRows(nodes, watermark);
					return {
						rows: [...rows, ...shown.rows.map((node) => sessionRow(node))],
						hidden: shown.hiddenCount
					};
				}
				// The current draft is pinned to the top of the workspace unless it lives in a
				// session folder, where it belongs under that folder instead.
				const currentBlankLoose = currentBlankId !== null && currentBlankId !== void 0 && (folderState?.placement?.sessions?.[currentBlankId] ?? null) === null && nodes.some((node) => node.id === currentBlankId);
				const pinnedId = currentBlankLoose ? currentBlankId : void 0;
				const byFolder = new Map();
				const loose = [];
				for (const node of nodes) {
					if (pinnedId !== void 0 && node.id === pinnedId) continue;
					const placed = folderState?.placement?.sessions?.[node.id];
					const folder = placed === void 0 || placed === null ? void 0 : allFolders.find((candidate) => candidate.id === placed);
					if (folder === void 0) loose.push(node);
					else {
						const list = byFolder.get(folder.id);
						if (list === void 0) byFolder.set(folder.id, [node]);
						else list.push(node);
					}
				}

				const sessionFolderRow = (folder, folderDepth = 0) => {
					const members = byFolder.get(folder.id) ?? [];
					const childFolders = allFolders.filter((candidate) => (candidate.parentId ?? null) === folder.id).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
					const expanded = folder.collapsed !== true;
					const renaming = folderDraft?.mode === "renameSession" && folderDraft.folderId === folder.id;
					const childDraft = folderDraft?.mode === "createSession" && (folderDraft.parentId ?? null) === folder.id;
					const countMembers = (id) => (byFolder.get(id) ?? []).length + allFolders.filter((candidate) => (candidate.parentId ?? null) === id).reduce((total, candidate) => total + countMembers(candidate.id), 0);
					rowKeys.push(`sessionFolder:${folder.id}`);
					const reorderDrop = sessionFolderReorderDrop(folder);
					const drop = reorderDrop ?? (drag === null || drag.accountKey !== group.key ? void 0 : {
						active: folderDropTarget === folder.id,
						onDragOver: (e) => {
							e.preventDefault();
							e.stopPropagation();
							e.dataTransfer.dropEffect = "move";
							if (folderDropTarget !== folder.id) setFolderDropTarget(folder.id);
							const rect = e.currentTarget.getBoundingClientRect();
							const ratio = (e.clientY - rect.top) / (rect.height || 1);
							const zone = ratio < 0.25 ? "before" : ratio > 0.75 ? "after" : "inside";
							setRowDropHint((current) => current?.id === folder.id && current.zone === zone ? current : {
								id: folder.id,
								zone
							});
						},
						onDragLeave: (e) => {
							if (leavesRow(e)) return;
							setFolderDropTarget((current) => current === folder.id ? null : current);
							setRowDropHint((current) => current?.id === folder.id ? null : current);
						},
						onDrop: (e) => {
							e.preventDefault();
							e.stopPropagation();
							const active = drag;
							const rect = e.currentTarget.getBoundingClientRect();
							const ratio = (e.clientY - rect.top) / (rect.height || 1);
							setFolderDropTarget(null);
							setRowDropHint(null);
							setDrag(null);
							sessionDropCommitted.current = true;
							if (active === null) return;
							if (ratio < 0.25) moveSessionToRoot(active.sessionId, folder.order - 250);
							else if (ratio > 0.75) moveSessionToRoot(active.sessionId, folder.order + 250);
							else moveSessionTo(active.sessionId, folder.id);
						}
					});
					const sessionFolderMarker = folderDrag?.kind === "session" && folderDrag.over?.id === folder.id ? folderDrag.over.half : null;
					const contentEntries = [...childFolders.map((child) => ({
						kind: "folder",
						key: child.order,
						folder: child
					})), ...members.map((node, index) => ({
						kind: "session",
						key: Number.isFinite(folderState?.sessionRootOrder?.[node.id]) ? folderState.sessionRootOrder[node.id] : NODE_ORDER_BASE + index * NODE_ORDER_STEP,
						node
					}))].sort((a, b) => a.key - b.key || (a.kind === "folder" ? -1 : 1));
					return (0, react_jsx_runtime.jsxs)("div", {
						className: clsx(WorkspaceBrowser_module_css_default.groupSection, "dft_folderSection", (sessionFolderMarker === "before" || rowDropHint?.id === folder.id && rowDropHint.zone === "before") && WorkspaceBrowser_module_css_default.workspaceDropBefore, (sessionFolderMarker === "after" || rowDropHint?.id === folder.id && rowDropHint.zone === "after") && WorkspaceBrowser_module_css_default.workspaceDropAfter),
						style: { "--dsh-workspace-indent": `${(folderDepth + 1) * 12}px` },
						children: [renaming ? renderSessionDraftRow(folderDepth + 1, folder) : (0, react_jsx_runtime.jsx)(FolderRowItem, {
							folder,
							depth: folderDepth + 1,
							expanded,
							revealed: revealFolder?.kind === "session" && revealFolder.id === folder.id,
							count: countMembers(folder.id),
							running: countRunning(members),
							completed: countCompleted(members),
							allowChild: folderDepth === 0,
							canNest: true,
							kind: "session",
							drop,
							onNewChild: () => {
								setFolderDraft({
									mode: "createSession",
									workspaceId,
									parentId: folder.id,
									value: "",
									error: null
								});
							},
							onNewSession: () => startSessionInFolder(group, folder.id),
							drag: {
								active: folderDrag?.kind === "session" && folderDrag.folderId === folder.id,
								start: () => {
									folderDragCommitted.current = false;
									setFolderDrag({
										kind: "session",
										folderId: folder.id,
										workspaceId,
										over: null
									});
								},
								end: () => {
									setFolderDrag(null);
									folderDragCommitted.current = false;
								}
							},
							t,
							onToggle: () => {
								folderTree.run({
									op: "setSessionFolderCollapsed",
									id: folder.id,
									collapsed: expanded
								}).catch((error) => {
									console.warn("session folder collapse rejected:", error);
								});
							},
							onRename: () => {
								setFolderDraft({
									mode: "renameSession",
									workspaceId,
									folderId: folder.id,
									value: folder.name,
									error: null
								});
							},
							onColor: (color) => {
								folderTree.run({
									op: "setSessionFolderColor",
									id: folder.id,
									color
								}).catch((error) => {
									console.warn("session folder color rejected:", error);
								});
							},
														onMoveToEnd: () => moveFolderToEnd("session", folder.id),
onDelete: () => {
								folderTree.run({
									op: "deleteSessionFolder",
									id: folder.id
								}).catch((error) => {
									console.warn("session folder delete rejected:", error);
								});
							}
						}), expanded ? [childDraft ? renderSessionDraftRow(folderDepth + 2, folder) : null, ...contentEntries.map((entry) => entry.kind === "folder" ? sessionFolderRow(entry.folder, folderDepth + 1) : sessionRow(entry.node, folder.id, (folderDepth + 2) * 12))] : []]
					}, `sessionFolder:${folder.id}`);
				};
				const pinnedNode = pinnedId === void 0 ? void 0 : nodes.find((node) => node.id === pinnedId);
				if (pinnedNode !== void 0) rows.push(sessionRow(pinnedNode));
				const entries = [...topFolders.map((folder) => ({
					kind: "folder",
					key: folder.order,
					folder
				})), ...loose.map((node, index) => ({
					kind: "session",
					key: Number.isFinite(folderState?.sessionRootOrder?.[node.id]) ? folderState.sessionRootOrder[node.id] : NODE_ORDER_BASE + index * NODE_ORDER_STEP,
					node
				}))].sort((a, b) => a.key - b.key || (a.kind === "folder" ? -1 : 1));
				// Reveal only rows that are actually hidden and need attention: the current
				// session, a running/waiting one, or a search jump. A click on a row that is
				// already visible must leave the rest of the list folded.
				const revealId = group.key === revealGroup ? revealSessionId : void 0;
				// A conversation inside a folder can sit past the folder fold. The folder row
				// itself must be shown before its expanded members can enter the DOM.
				const interestedFolderIds = new Set();
				const revealFolderId = revealFolder?.kind === "session" && revealFolder.workspaceId === workspaceId ? revealFolder.id : null;
				for (let folderId = revealFolderId, seen = new Set(); folderId !== null && folderId !== void 0 && !seen.has(folderId);) {
					seen.add(folderId);
					interestedFolderIds.add(folderId);
					folderId = sessionFolderById.get(folderId)?.parentId ?? null;
				}
				for (const sessionId of [revealId, current]) {
					let folderId = folderState?.placement?.sessions?.[sessionId] ?? null;
					for (const seen = new Set(); folderId !== null && folderId !== void 0 && !seen.has(folderId);) {
						seen.add(folderId);
						interestedFolderIds.add(folderId);
						folderId = sessionFolderById.get(folderId)?.parentId ?? null;
					}
				}
				let limit = watermark;
				for (let i = 0; i < entries.length; i += 1) {
					const entry = entries[i];
					if (entry.kind === "folder") {
						if (interestedFolderIds.has(entry.folder.id) && i + 1 > limit) limit = i + 1;
						continue;
					}
					const node = entry.node;
					const interesting = node.id === revealId || i + 1 <= SESSION_WATERMARK_AUTO_MAX && !node.blank && (node.running || node.runningSubagentCount > 0 || node.pendingInteraction !== void 0 || node.completed || node.id === current);
					if (interesting && i + 1 > limit) limit = i + 1;
				}
				const shownEntries = entries.slice(0, limit);
				// Drafts never hide behind the fold, exactly like the native list.
				for (let i = limit; i < entries.length; i += 1) if (entries[i].kind === "session" && entries[i].node.blank) shownEntries.push(entries[i]);
				const hiddenEntries = entries.length - shownEntries.length;
				for (const entry of shownEntries) rows.push(entry.kind === "folder" ? sessionFolderRow(entry.folder) : sessionRow(entry.node));
				return {
					rows,
					hidden: hiddenEntries,
					hiddenFolders: shownEntries.length === 0 ? 0 : entries.filter((entry) => !shownEntries.includes(entry) && entry.kind === "folder").length
				};
			};
			const groupRows = [];
			if (folderDraft?.mode === "create" && (folderDraft.parentId ?? null) === null) groupRows.push(renderDraftRow(0));
			const rootNodes = folderState === null ? rootGroups.filter((group) => group.key !== "" && folderOfGroup(group.key) === null).map((group, index) => ({
				kind: "workspace",
				key: NODE_ORDER_BASE + index * NODE_ORDER_STEP,
				group
			})) : (() => {
				const nodes = [];
				let index = 0;
				for (const group of rootGroups) {
					if (group.key === "" || folderOfGroup(group.key) !== null) continue;
					nodes.push({
						kind: "workspace",
						key: NODE_ORDER_BASE + index * NODE_ORDER_STEP,
						group
					});
					index += 1;
				}
				for (const folder of folderChildren(folderState, null)) nodes.push({
					kind: "folder",
					key: folder.order,
					folder
				});
				return nodes.sort((a, b) => a.key - b.key || (a.kind === "folder" ? -1 : 1));
			})();
			for (const [index, node] of rootNodes.entries()) groupRows.push(node.kind === "folder" ? renderFolder(node.folder, 0, index === 0) : renderGroup(node.group, 0, index === 0));
			const ungroupedGroup = rootGroups.find((group) => group.key === "");
			if (ungroupedGroup !== void 0) groupRows.push(renderGroup(ungroupedGroup, 0));
			//#endregion
			return (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.HoverCardGroup, {
				className: clsx(WorkspaceBrowser_module_css_default.treeBody, WorkspaceBrowser_module_css_default.wide),
				children: [
					workspaceDropAtListStart && (0, react_jsx_runtime.jsx)("span", {
						className: WorkspaceBrowser_module_css_default.listTopDropIndicator,
						"aria-hidden": "true"
					}),
					(0, react_jsx_runtime.jsxs)(AnimatedRows, {
						className: clsx(WorkspaceBrowser_module_css_default.list, workspaceDropAtListStart && WorkspaceBrowser_module_css_default.listTopDropActive),
						label: t("section.sessions"),
						rowKeys,
						ready: list.phase === "ready" && workspaceReady && !rowDragActive,
						resetKey: JSON.stringify([animationResetKey, watermarkMotionKey]),
						children: [groups.length === 0 && (0, react_jsx_runtime.jsx)(EmptySessions, {
							rowState,
							onLeaveArchivedOnly,
							t
						}), groupRows]
					}),
					(0, react_jsx_runtime.jsx)("span", { className: WorkspaceBrowser_module_css_default.fade })
				]
			});
		}
		/** The flat "In one list" body: every session is one draggable top-level row. */
		function FlatList({ list, sessionIds, rowState, onLeaveArchivedOnly, useSessionStatus, open, onSessionRenameRequest, usePanelInfo, setSessionOrder, workspaceReady, animationResetKey, revealSessionId, onSessionRevealed, renderSlot, sessionColors = null, attention = false, colored = false, today = false, tabFiltered = false, workspaceFiltered = false, workspaceTitles = null, onShowAll, draggable = true, t }) {
			const panelActive = usePanelInfo((info) => info.activePanelId !== null);
			const statuses = useSessionStatus((s) => s);
			const rows = (0, react.useMemo)(() => deriveFlat(list, sessionIds, rowState, statuses), [
				list,
				sessionIds,
				rowState,
				statuses
			]);
			const [drag, setDrag] = (0, react.useState)(null);
			const dropCommitted = (0, react.useRef)(false);
			useNativeDragAcceptance(drag !== null);
			const currentId = panelActive ? void 0 : Object.values(list.byId).find((session) => (session.retainedBy.mainView ?? 0) > 0)?.id;
			const commitDrag = (activeDrag, over) => {
				if (dropCommitted.current) return;
				dropCommitted.current = true;
				setDrag(null);
				const nextOrder = sessionDragOrder(sessionIds, rows, activeDrag, over);
				if (nextOrder !== void 0) setSessionOrder(FLAT_SESSION_ORDER_KEY, nextOrder);
			};
			const now = Date.now();
			return (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.HoverCardGroup, {
				className: clsx(WorkspaceBrowser_module_css_default.treeBody, WorkspaceBrowser_module_css_default.wide),
				children: [(0, react_jsx_runtime.jsxs)(AnimatedRows, {
					className: clsx(WorkspaceBrowser_module_css_default.list, WorkspaceBrowser_module_css_default.flatList),
					label: t("section.sessions"),
					rowKeys: rows.length === 0 ? ["empty"] : rows.map((row) => `session:${row.id}`),
					ready: list.phase === "ready" && workspaceReady && drag === null,
					resetKey: animationResetKey,
					children: [rows.length === 0 && (0, react_jsx_runtime.jsx)(EmptySessions, {
						rowState,
						onLeaveArchivedOnly,
						attention,
						colored,
						today,
						tabFiltered,
						workspaceFiltered,
						onShowAll,
						t
					}), rows.map((node) => {
						const active = drag !== null && drag.pinned === node.pinned;
						const normalizeHalf = (half) => node.blank ? "after" : half;
						return (0, react_jsx_runtime.jsx)(SessionNodeItem, {
							node,
							currentId,
							now,
							onOpen: open,
							onRenameRequest: onSessionRenameRequest,
							renderSlot,
							color: sessionColors?.[node.id] ?? null,
							compact: attention || colored || today,
							workspace: workspaceTitles === null ? null : workspaceTitles.get(node.id) ?? t("group.ungrouped"),
							revealed: node.id === revealSessionId,
							onReveal: node.id === revealSessionId ? () => {
																onSessionRevealed(node.id);
							} : void 0,
							drag: draggable ? {
								start: () => {
									dropCommitted.current = false;
									setDrag({
										accountKey: FLAT_SESSION_ORDER_KEY,
										sessionId: node.id,
										pinned: node.pinned,
										over: null
									});
								},
								active,
								marker: active && drag.over?.id === node.id ? drag.over.half : null,
								hover: (half) => {
									setDrag((current) => current === null ? current : {
										...current,
										over: {
											id: node.id,
											half: normalizeHalf(half)
										}
									});
								},
								drop: (half) => {
									if (drag !== null) commitDrag(drag, {
										id: node.id,
										half: normalizeHalf(half)
									});
								},
								end: () => {
									if (drag?.over !== null && drag?.over !== void 0) commitDrag(drag, drag.over);
									else setDrag(null);
									dropCommitted.current = false;
								}
							} : void 0,
							t
						}, node.id);
					})]
				}), (0, react_jsx_runtime.jsx)("span", { className: WorkspaceBrowser_module_css_default.fade })]
			});
		}
		/**
		* Start a new session from a grouped quick-filter list. Every quick filter
		* hides blank drafts (and the archived-only view hides normal sessions), so
		* leave those scopes and unfold the workspace before opening the draft.
		*/
		function startSessionFromGroupedFilter(workspaceId, { clearFilters, setArchivedFilter, setGroupExpanded, startSession, archivedOnly = false }) {
			clearFilters();
			if (archivedOnly) setArchivedFilter("default");
			setGroupExpanded(workspaceId, true);
			startSession(workspaceId);
		}
		/** Quick-filter rows grouped by owning workspace, with a compact group header. */
		function GroupedFilterList({ list, sessionIds, rowState, onLeaveArchivedOnly, useSessionStatus, open, onSessionRenameRequest, usePanelInfo, workspaceReady, revealSessionId, onSessionRevealed, renderSlot, sessionColors = null, attention = false, colored = false, today = false, tabFiltered = false, workspaceFiltered = false, onShowAll, workspaceTitles = null, workspaceIds = null, onStartSession, newShortcut, t }) {
			const panelActive = usePanelInfo((info) => info.activePanelId !== null);
			const statuses = useSessionStatus((s) => s);
			const rows = (0, react.useMemo)(() => deriveFlat(list, sessionIds, rowState, statuses), [
				list,
				sessionIds,
				rowState,
				statuses
			]);
			const groups = (0, react.useMemo)(() => {
				const byKey = new Map();
				for (const node of rows) {
					const key = workspaceIds?.get(node.id) ?? "";
					let group = byKey.get(key);
					if (group === void 0) {
						group = {
							key,
							title: workspaceTitles?.get(node.id) ?? t("group.ungrouped"),
							nodes: [],
							first: byKey.size
						};
						byKey.set(key, group);
					}
					group.nodes.push(node);
				}
				return [...byKey.values()].sort((a, b) => a.key === "" ? 1 : b.key === "" ? -1 : a.first - b.first);
			}, [rows, workspaceIds, workspaceTitles, t]);
			const currentId = panelActive ? void 0 : Object.values(list.byId).find((session) => (session.retainedBy.mainView ?? 0) > 0)?.id;
			const now = Date.now();
			const empty = rows.length === 0;
			return (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.HoverCardGroup, {
				className: clsx(WorkspaceBrowser_module_css_default.treeBody, WorkspaceBrowser_module_css_default.wide),
				children: [(0, react_jsx_runtime.jsx)("div", {
					className: clsx(WorkspaceBrowser_module_css_default.list, WorkspaceBrowser_module_css_default.flatList, "dft_groupedList"),
					role: "tree",
					"aria-label": t("section.sessions"),
					children: empty ? (0, react_jsx_runtime.jsx)(EmptySessions, {
						rowState,
						onLeaveArchivedOnly,
						attention,
						colored,
						today,
						tabFiltered,
						workspaceFiltered,
						onShowAll,
						t
					}) : groups.map((group) => (0, react_jsx_runtime.jsxs)("div", {
						className: "dft_groupSection",
						role: "presentation",
						children: [(0, react_jsx_runtime.jsxs)("div", {
							className: "dft_groupHeading",
							role: "presentation",
							children: [(0, react_jsx_runtime.jsx)(group.key === "" ? _deepseek_ai_dsh_client_ui_primitives.IconQueueOutlineRegular : _deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 14 }),
								(0, react_jsx_runtime.jsx)("span", {
									className: "dft_groupTitle",
									children: group.title
								}),
								(0, react_jsx_runtime.jsx)("span", {
									className: "dft_groupCount",
									children: group.nodes.length
								}),
								group.key !== "" && (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
									label: t("actions.newSession"),
									shortcutKeys: newShortcut?.keys,
									side: "bottom",
									align: "end",
									delayMs: 500,
									portal: true,
									children: (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "dft_groupAdd",
										"aria-keyshortcuts": newShortcut?.aria,
										"aria-label": t("actions.newSession.aria", { name: group.title }),
										onClick: () => {
											onStartSession?.(group.key);
										},
										children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconNewChatOutlineRegular, {})
									})
								})]
						}), group.nodes.map((node) => (0, react_jsx_runtime.jsx)(SessionNodeItem, {
							node,
							currentId,
							now,
							onOpen: open,
							onRenameRequest: onSessionRenameRequest,
							renderSlot,
							color: sessionColors?.[node.id] ?? null,
							revealed: node.id === revealSessionId,
							onReveal: node.id === revealSessionId ? () => {
								onSessionRevealed(node.id);
							} : void 0,
							t
						}, node.id))]
					}, group.key))
				}), (0, react_jsx_runtime.jsx)("span", { className: WorkspaceBrowser_module_css_default.fade })]
			});
		}
		/** Two-state view switch for quick-filter rows: flat list or grouped by workspace. */
		function QuickGroupToggle({ grouped, onChange, t }) {
			return (0, react_jsx_runtime.jsx)("div", {
				className: "dft_groupSwitch",
				role: "group",
				"aria-label": t("groupView.label"),
				children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
					label: t("groupView.list"),
					side: "bottom",
					align: "end",
					delayMs: 500,
					portal: true,
					children: (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "dft_groupOption",
						"aria-pressed": !grouped,
						"aria-label": t("groupView.list"),
						onClick: () => {
							onChange(false);
						},
						children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFlatListOutlineRegular, { size: 14 })
					})
				}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
					label: t("groupView.workspace"),
					side: "bottom",
					align: "end",
					delayMs: 500,
					portal: true,
					children: (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "dft_groupOption",
						"aria-pressed": grouped,
						"aria-label": t("groupView.workspace"),
						onClick: () => {
							onChange(true);
						},
						children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconWorkspaceTreeOutlineRegular, { size: 14 })
					})
				})]
			});
		}
		/** Scope and mode chips shown only while a search is active. */
		function SearchFilters({ workspaces, scope, onScope, mode, onMode, t, rootRef }) {
			const [menuOpen, setMenuOpen] = (0, react.useState)(false);
			const selected = workspaces.find((workspace) => workspace.workspaceId === scope);
			const scopeLabel = selected === void 0 ? t("search.scope.all") : selected.title;
			const modes = [
				{ id: "sessions", label: t("search.mode.sessions") },
				{ id: "questions", label: t("search.mode.questions") },
				{ id: "folders", label: t("search.mode.folders") }
			];
			return (0, react_jsx_runtime.jsxs)("div", {
				ref: rootRef,
				className: "dft_searchFilters",
				children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
					open: menuOpen,
					onClose: () => {
						setMenuOpen(false);
					},
					items: [{
						id: "all",
						label: t("search.scope.all"),
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 14 })
					}, ...workspaces.map((workspace) => ({
						id: workspace.workspaceId,
						label: workspace.title,
						icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 14 })
					}))],
					selectedIds: [scope],
					onSelect: (id) => {
						onScope(id);
						setMenuOpen(false);
					},
					align: "start",
					dense: true,
					portal: true,
					listClassName: "dft_searchScopeMenu",
					anchor: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
						label: t("search.scope.aria"),
						side: "bottom",
						delayMs: 500,
						children: (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "dft_searchScope",
							"aria-label": `${t("search.scope.aria")}: ${scopeLabel}`,
							"aria-haspopup": "menu",
							"aria-expanded": menuOpen,
							onClick: () => {
								setMenuOpen((value) => !value);
							},
							children: [
								(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 12 }),
								(0, react_jsx_runtime.jsx)("span", {
									className: "dft_searchScopeLabel",
									children: scopeLabel
								}),
								(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { size: 10 }),
								(0, react_jsx_runtime.jsx)("span", {
									className: "dft_searchHitArea",
									"aria-hidden": true
								})
							]
						})
					})
				}), (0, react_jsx_runtime.jsxs)("div", {
					className: "dft_searchModeGroup",
					role: "group",
					"aria-label": t("search.mode.aria"),
					children: modes.map((entry) => (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "dft_searchMode",
						"aria-pressed": mode === entry.id,
						onClick: () => {
							onMode(entry.id);
						},
						children: [entry.label, (0, react_jsx_runtime.jsx)("span", {
							className: "dft_searchHitArea",
							"aria-hidden": true
						})]
					}, entry.id))
				})]
			});
		}
		/** Flat search body: local metadata matches plus the current Host result page. */
		function SearchResults({ useSessions, useSessionStatus, open, onOpenFolder, onUnarchive, onClear, workspaces, scopeSessionIds, scopeWorkspaceId, folderState, archivedSessionIds, archivedFilter, query, mode, searchKey, remote, resultLimit, usePanelInfo, t }) {
			const panelActive = usePanelInfo((info) => info.activePanelId !== null);
			const list = useSessions((s) => s);
			const statuses = useSessionStatus((s) => s);
			const currentRemote = remote.query === query && remote.key === searchKey ? remote : {
				query,
				key: searchKey,
				status: "loading",
				items: [],
				hasMore: false
			};
			const folderResults = (0, react.useMemo)(() => {
				if (mode !== "folders") return {
					items: [],
					hasMore: false
				};
				const page = deriveFolderResults(folderState, workspaces, query, scopeWorkspaceId, resultLimit);
				return {
					items: page.items.map((item) => ({
						...item,
						workspace: item.folderKind === "workspace" ? t("search.folderGlobal") : item.workspace || t("group.ungrouped"),
						snippet: item.folderKind === "workspace" ? `· ${t("search.folderWorkspaces", { n: item.count })}` : `· ${t("search.folderSessions", { n: item.count })}`
					})),
					hasMore: page.hasMore
				};
			}, [
				mode,
				folderState,
				workspaces,
				query,
				scopeWorkspaceId,
				resultLimit,
				t
			]);
			const results = (0, react.useMemo)(() => mode === "folders" ? folderResults : mode === "questions" ? deriveQuestionResults(list, workspaces, archivedSessionIds, archivedFilter, statuses, currentRemote, resultLimit) : deriveSearchResults(list, workspaces, query, archivedSessionIds, archivedFilter, statuses, currentRemote, resultLimit, scopeSessionIds), [
				list,
				workspaces,
				query,
				mode,
				scopeSessionIds,
				archivedSessionIds,
				archivedFilter,
				statuses,
				currentRemote,
				resultLimit,
				folderResults
			]);
			const pending = mode !== "folders" && currentRemote.status === "loading";
			const currentId = panelActive ? void 0 : Object.values(list.byId).find((session) => (session.retainedBy.mainView ?? 0) > 0)?.id;
			return (0, react_jsx_runtime.jsxs)("div", {
				className: clsx(WorkspaceBrowser_module_css_default.treeBody, WorkspaceBrowser_module_css_default.wide),
				children: [(0, react_jsx_runtime.jsxs)("div", {
					className: WorkspaceBrowser_module_css_default.list,
					children: [
						(0, react_jsx_runtime.jsx)("div", {
							className: WorkspaceBrowser_module_css_default.searchTree,
							role: "tree",
							"aria-label": t("search.results.aria"),
							children: results.items.map((result) => (0, react_jsx_runtime.jsx)(SearchResultItem, {
								result,
								currentId,
								onOpen: open,
								onOpenFolder,
								onUnarchive,
								t
							}, result.id))
						}),
						pending && (0, react_jsx_runtime.jsx)("div", {
							role: "status",
							"aria-label": t("search.pending"),
							children: (results.items.length === 0 ? [0, 1] : [0]).map((i) => (0, react_jsx_runtime.jsxs)("div", {
								className: WorkspaceBrowser_module_css_default.skeletonRow,
								"aria-hidden": "true",
								children: [(0, react_jsx_runtime.jsx)("span", { className: WorkspaceBrowser_module_css_default.skeletonDot }), (0, react_jsx_runtime.jsxs)("span", {
									className: WorkspaceBrowser_module_css_default.skeletonBars,
									children: [(0, react_jsx_runtime.jsx)("span", { className: WorkspaceBrowser_module_css_default.skeletonBar }), (0, react_jsx_runtime.jsx)("span", { className: clsx(WorkspaceBrowser_module_css_default.skeletonBar, WorkspaceBrowser_module_css_default.skeletonBarWide) })]
								})]
							}, i))
						}),
						!pending && results.items.length === 0 && (0, react_jsx_runtime.jsxs)("div", {
							className: clsx(WorkspaceBrowser_module_css_default.emptyState, "dft_searchEmpty"),
							"data-row-key": "search-empty",
							children: [
								mode === "folders" ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 24 }) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconSearchOutlineRegular, { size: 24 }),
								(0, react_jsx_runtime.jsx)("div", {
									className: "dft_searchEmptyTitle",
									children: mode === "questions" ? t("search.noQuestionMatches") : mode === "folders" ? t("search.noFolderMatches") : t("search.noMatches")
								}),
								(0, react_jsx_runtime.jsx)("div", {
									className: "dft_searchEmptyHint",
									children: t("search.emptyHint")
								}),
								(0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: WorkspaceBrowser_module_css_default.emptyAction,
									onClick: onClear,
									children: t("search.clearQuery")
								})
							]
						}),
						results.hasMore && (0, react_jsx_runtime.jsx)("div", {
							className: WorkspaceBrowser_module_css_default.searchStatus,
							children: t("search.hasMore", { n: resultLimit })
						})
					]
				}), (0, react_jsx_runtime.jsx)("span", { className: WorkspaceBrowser_module_css_default.fade })]
			});
		}
		/**
		* Render the browsing region.
		* @param props - composed slot props (shell owner share + store + injected actions).
		* @returns the region element tree.
		*/
		function WorkspaceBrowser({ wide, usePanelInfo, expandSidebar, useSessions, useSessionStatus, useWorkspaces, useStore, actions, startSession, open, requestSessionRename, notifyArchivedNotOpenable, renameWorkspace, deleteWorkspace, insertWorkspaceBefore, unarchiveSession, createWorkspace, searchSessions, searchResultLimit, useDirectoryFlow, useHostInfo, useShortcuts, useWorkspaceShortcuts, requestSearch, requestAddWorkspace, closeAddWorkspace, setDirectoryBusy, renderSlot, folderTree, getCurrentSession, t }) {
			const home = useHostInfo((info) => info.home);
			const shortcuts = useShortcuts((rows) => rows);
			const searchShortcut = shortcuts.find((row) => row.id === "session.search");
			const addShortcut = shortcuts.find((row) => row.id === "workspace.add");
			const newShortcut = shortcuts.find((row) => row.id === "session.new");
			const shortcutState = useWorkspaceShortcuts((state) => state);
			const list = useSessions((state) => state);
			const folderSnapshot = useFolderSnapshot(folderTree);
			const folderState = folderSnapshot.state;
			const statuses = useSessionStatus((s) => s);
			/**
			* A session that starts running turns palette-green the moment the run
			* begins — i.e. as soon as the user sends a prompt — so an unanswered
			* thread stands out in the sidebar without waiting for it to finish.
			* One batch write per pass. Sessions already coloured are left alone,
			* and an id is only painted once per run, so clearing a colour sticks
			* until that session is prompted again.
			*
			* This lives on WorkspaceBrowser rather than SessionTree: the tree is
			* not mounted when the sidebar shows a filtered tab or the flat list,
			* and auto-colouring must still happen there. The switch and the colour
			* come from the plugin's settings section (stored in the folder document).
			*/
			const autoColorTried = (0, react.useRef)(new Set());
			(0, react.useEffect)(() => {
				if (!folderState) return;
				const preferences = folderState.preferences ?? {};
				if (preferences.autoColorOnRun === false) return;
				const autoColor = preferences.autoColor ?? AUTO_SESSION_GREEN;
				const colors = {};
				let count = 0;
				for (const [id, status] of statuses) {
					const running = (status?.running ?? list.byId?.[id]?.running) === true;
					if (!running) {
						autoColorTried.current.delete(id);   // next prompt starts a new run
						continue;
					}
					if (list.byId?.[id]?.origin === "subagent") continue;
					if ((folderState.sessionColors?.[id] ?? null) !== null) continue;
					if (autoColorTried.current.has(id)) continue;
					autoColorTried.current.add(id);
					colors[id] = autoColor;
					count += 1;
				}
				if (count === 0) return;
				folderTree.run({
					op: "setSessionColors",
					colors
				}).catch((err) => {
					console.warn("[dsh-folder-tree] auto colour failed", err);
				});
			}, [statuses, folderState, folderTree, list]);
			const storedWorkspaces = useWorkspaces((state) => state.items);
			const defaultWorkspaceName = t("workspace.defaultName");
			const workspaces = (0, react.useMemo)(() => storedWorkspaces.map((workspace) => ({
				...workspace,
				title: workspaceDisplayTitle(workspace.title, defaultWorkspaceName)
			})), [storedWorkspaces, defaultWorkspaceName]);
			// Scope follows the sidebar's display: a session moved between Workspaces is
			// searched where the user sees it, not where its cwd says it lives.
			const displayWorkspaces = (0, react.useMemo)(() => applySessionWorkspaceOverrides(workspaces, folderState), [
				workspaces,
				folderState
			]);
			const workspaceTitleBySession = (0, react.useMemo)(() => {
				const titles = new Map();
				for (const workspace of displayWorkspaces) for (const sessionId of workspace.sessionIds) if (!titles.has(sessionId)) titles.set(sessionId, workspace.title);
				for (const sessionId of list.ids) {
					if (titles.has(sessionId)) continue;
					const label = workspaceLabel(list.byId[sessionId]?.cwd);
					if (label !== "") titles.set(sessionId, label);
				}
				return titles;
			}, [displayWorkspaces, list]);
			const workspaceIdBySession = (0, react.useMemo)(() => {
				const ids = new Map();
				for (const workspace of displayWorkspaces) for (const sessionId of workspace.sessionIds) ids.set(sessionId, workspace.workspaceId);
				return ids;
			}, [displayWorkspaces]);
			const folderAncestorIdsBySession = (0, react.useMemo)(() => {
				const parents = new Map((folderState?.sessionFolders ?? []).map((folder) => [folder.id, folder.parentId ?? null]));
				const result = new Map();
				for (const [sessionId, folderId] of Object.entries(folderState?.placement?.sessions ?? {})) {
					if (!folderId) continue;
					const ancestors = new Set();
					let current = folderId;
					let guard = 0;
					while (current && guard < 64) {
						if (ancestors.has(current)) break;
						ancestors.add(current);
						current = parents.get(current) ?? null;
						guard += 1;
					}
					if (ancestors.size > 0) result.set(sessionId, ancestors);
				}
				return result;
			}, [folderState]);
			const hasUngroupedSessions = (0, react.useMemo)(() => list.ids.some((id) => list.byId[id] !== void 0 && !workspaceIdBySession.has(id)), [list, workspaceIdBySession]);
			const workspacePhase = useWorkspaces((state) => state.phase);
			const workspaceStreamState = useWorkspaces((state) => state.state);
			const archivedSessionIds = useWorkspaces((state) => state.archivedSessionIds);
			const pinnedSessionIds = useWorkspaces((state) => state.pinnedSessionIds);
			const directoryFlowAvailable = useDirectoryFlow((occupied) => occupied);
			const groupBy = useStore((s) => s.groupBy);
			const orderBy = useStore((s) => s.orderBy);
			const archivedFilter = useStore((s) => s.archivedFilter ?? "default");
			const groupExpansion = useStore((s) => s.groupExpansion);
			const sessionOrderByAccount = useStore((s) => s.sessionOrderByAccount);
			const guardedOpen = (sessionId) => {
				if (archivedSessionIds.includes(sessionId)) {
					notifyArchivedNotOpenable();
					return;
				}
				open(sessionId);
			};
			const leaveArchivedOnly = () => {
				actions.setArchivedFilter("default");
			};
			const workspaceReady = workspacePhase === "ready" && workspaceStreamState !== "loading";
			const mainSessionId = Object.values(list.byId).find((session) => (session.retainedBy.mainView ?? 0) > 0)?.id;
			const currentBlank = mainSessionId !== void 0 && list.byId[mainSessionId]?.blank === true ? mainSessionId : void 0;
			const ungroupedMemberIds = (0, react.useMemo)(() => {
				const accounted = new Set(workspaces.flatMap((workspace) => workspace.sessionIds));
				return list.ids.filter((id) => list.byId[id] !== void 0 && !accounted.has(id));
			}, [list, workspaces]);
			const orderState = (0, react.useMemo)(() => ({
				pinnedSessionIds,
				archivedSessionIds
			}), [archivedSessionIds, pinnedSessionIds]);
			const rowState = (0, react.useMemo)(() => ({
				...orderState,
				archivedFilter
			}), [orderState, archivedFilter]);
			const [tabs, setTabs] = (0, react.useState)(() => readTabs(t));
			const [activeTabId, setActiveTabId] = (0, react.useState)(null);
			const [tabSettingsOpen, setTabSettingsOpen] = (0, react.useState)(false);
			const [selectionMode, setSelectionMode] = (0, react.useState)(false);
			const [selectedSessionIds, setSelectedSessionIds] = (0, react.useState)(() => new Set());
			const [selectionDeleteOpen, setSelectionDeleteOpen] = (0, react.useState)(false);
			const selectionAnchorRef = (0, react.useRef)(null);
			const selectionRootRef = (0, react.useRef)(null);
			const [selectionBarBox, setSelectionBarBox] = (0, react.useState)(null);
			const [workspaceFilter, setWorkspaceFilter] = (0, react.useState)(null);
			const [groupFiltered, setGroupFiltered] = (0, react.useState)(false);
			const visibleTabs = tabs.filter((tab) => tab.hidden !== true);
			const activeTab = tabs.find((tab) => tab.id === activeTabId && tab.hidden !== true) ?? null;
			const workspaceFilterOptions = (0, react.useMemo)(() => workspaceFilterOptionsForTab(activeTab, displayWorkspaces, hasUngroupedSessions), [activeTab, displayWorkspaces, hasUngroupedSessions]);
			const activeTabRef = (0, react.useRef)(null);
			const filterTabsRef = (0, react.useRef)(null);
			const coloredOnly = activeTab !== null && activeTab.color === "yes" && activeTab.status === "any" && activeTab.time === "any" && activeTab.workspaces.length === 0 && activeTab.folder === "any";
			const attentionOnly = activeTab !== null && activeTab.color === "any" && activeTab.status === "pending" && activeTab.time === "any" && activeTab.workspaces.length === 0 && activeTab.folder === "any";
			const todayOnly = activeTab !== null && activeTab.color === "any" && activeTab.status === "any" && activeTab.time === "today" && activeTab.workspaces.length === 0 && activeTab.folder === "any";
			const attentionSessionIds = (0, react.useMemo)(() => {
				const archived = new Set(archivedSessionIds);
				const pinned = new Set(pinnedSessionIds);
				return list.ids.flatMap((id) => {
					const session = list.byId[id];
					if (session === void 0 || session.origin === "subagent" || session.blank === true || archived.has(id)) return [];
					if (workspaceFilter !== null && (workspaceIdBySession.get(id) ?? "") !== workspaceFilter) return [];
					const node = sessionNode(session, list, statuses, pinned, archived);
					return isSessionRunning(node) || node.completed === true ? [node] : [];
				}).sort((left, right) => {
					if (left.updatedAt !== right.updatedAt) return right.updatedAt - left.updatedAt;
					return left.id < right.id ? -1 : 1;
				}).map((node) => node.id);
			}, [archivedSessionIds, list, pinnedSessionIds, statuses, workspaceFilter, workspaceIdBySession]);
			const coloredSessionIds = (0, react.useMemo)(() => {
				const archived = new Set(archivedSessionIds);
				const colors = folderState?.sessionColors ?? {};
				return list.ids.flatMap((id) => {
					const session = list.byId[id];
					if (session === void 0 || session.origin === "subagent" || session.blank === true || archived.has(id) || !colors[id]) return [];
					if (workspaceFilter !== null && (workspaceIdBySession.get(id) ?? "") !== workspaceFilter) return [];
					return [{ id, updatedAt: session.updatedAt }];
				}).sort((left, right) => {
					if (left.updatedAt !== right.updatedAt) return right.updatedAt - left.updatedAt;
					return left.id < right.id ? -1 : 1;
				}).map((entry) => entry.id);
			}, [archivedSessionIds, folderState, list, workspaceFilter, workspaceIdBySession]);
			const dayKey = new Date().toDateString();
			const todayStartTime = (0, react.useMemo)(() => startOfLocalDay(0), [dayKey]);
			const todaySessionIds = (0, react.useMemo)(() => {
				const archived = new Set(archivedSessionIds);
				return list.ids.flatMap((id) => {
					const session = list.byId[id];
					if (session === void 0 || session.origin === "subagent" || session.blank === true || archived.has(id)) return [];
					if (!(session.updatedAt >= todayStartTime)) return [];
					if (workspaceFilter !== null && (workspaceIdBySession.get(id) ?? "") !== workspaceFilter) return [];
					return [{ id, updatedAt: session.updatedAt }];
				}).sort((left, right) => {
					if (left.updatedAt !== right.updatedAt) return right.updatedAt - left.updatedAt;
					return left.id < right.id ? -1 : 1;
				}).map((entry) => entry.id);
			}, [archivedSessionIds, list, todayStartTime, workspaceFilter, workspaceIdBySession]);
			const tabTimeBounds = (0, react.useMemo)(() => ({
				today: todayStartTime,
				yesterday: startOfLocalDay(-1),
				last2: startOfLocalDay(-1),
				last3: startOfLocalDay(-2),
				last7: startOfLocalDay(-6)
			}), [dayKey, todayStartTime]);
			const tabSessionIdsById = (0, react.useMemo)(() => {
				const archived = new Set(archivedSessionIds);
				const pinned = new Set(pinnedSessionIds);
				const colors = folderState?.sessionColors ?? {};
				const buckets = new Map(tabs.map((tab) => [tab.id, []]));
				for (const id of list.ids) {
					const session = list.byId[id];
					if (session === void 0 || session.origin === "subagent" || session.blank === true || archived.has(id)) continue;
					if (workspaceFilter !== null && (workspaceIdBySession.get(id) ?? "") !== workspaceFilter) continue;
					const node = sessionNode(session, list, statuses, pinned, archived);
					for (const tab of tabs) {
						if (tabMatches(tab, session, node, colors, tabTimeBounds, workspaceIdBySession, folderAncestorIdsBySession)) buckets.get(tab.id).push({ id, updatedAt: session.updatedAt });
					}
				}
				const result = {};
				for (const tab of tabs) {
					result[tab.id] = buckets.get(tab.id).sort((left, right) => {
						if (left.updatedAt !== right.updatedAt) return right.updatedAt - left.updatedAt;
						return left.id < right.id ? -1 : 1;
					}).map((entry) => entry.id);
				}
				return result;
			}, [archivedSessionIds, folderAncestorIdsBySession, folderState, list, pinnedSessionIds, statuses, tabs, tabTimeBounds, workspaceFilter, workspaceIdBySession]);
			const activeTabSessionIds = activeTab === null ? [] : tabSessionIdsById[activeTab.id] ?? [];
			const filterRowState = (0, react.useMemo)(() => ({
				...rowState,
				archivedFilter: "default"
			}), [rowState]);
			(0, react.useEffect)(() => {
				if (isWorkspaceFilterInScope(workspaceFilter, workspaceFilterOptions)) return;
				setWorkspaceFilter(null);
			}, [workspaceFilter, workspaceFilterOptions]);
			(0, react.useEffect)(() => {
				if (groupBy !== "flat" && activeTab === null && workspaceFilter !== null) setWorkspaceFilter(null);
			}, [groupBy, activeTab, workspaceFilter]);
			(0, react.useEffect)(() => {
				if (activeTabId !== null && !tabs.some((tab) => tab.id === activeTabId && tab.hidden !== true)) setActiveTabId(null);
			}, [activeTabId, tabs]);
			(0, react.useEffect)(() => {
				if (activeTabId === null) return;
				activeTabRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
			}, [activeTabId, visibleTabs.length]);
			const clearQuickFilters = () => {
				setActiveTabId(null);
				setWorkspaceFilter(null);
				if (filterTabsRef.current !== null) filterTabsRef.current.scrollLeft = 0;
			};
			const startSessionFromGroup = (workspaceId) => {
				startSessionFromGroupedFilter(workspaceId, {
					clearFilters: clearQuickFilters,
					setArchivedFilter: actions.setArchivedFilter,
					setGroupExpanded: actions.setGroupExpanded,
					startSession,
					archivedOnly: archivedFilter === "only"
				});
			};
			(0, react.useEffect)(() => {
				if ((activeTab === null && workspaceFilter === null) || selectionMode) return;
				const onKeyDown = (event) => {
					if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
					if (document.querySelector('[role="dialog"][aria-modal="true"], [role="menu"], [role="listbox"]')) return;
					const target = event.target;
					if (target instanceof HTMLElement && target.closest('input, textarea, [contenteditable="true"]')) return;
					event.preventDefault();
					clearQuickFilters();
				};
				document.addEventListener("keydown", onKeyDown);
				return () => document.removeEventListener("keydown", onKeyDown);
			}, [activeTab, workspaceFilter, selectionMode]);
			const visibleSessionIds = () => [...document.querySelectorAll('[data-row-key^="session:"]')].map((element) => element.getAttribute("data-row-key").slice("session:".length)).filter((sessionId) => list.byId[sessionId] !== void 0 && !list.byId[sessionId].blank);
			const toggleSessionSelection = (sessionId, extend) => {
				const ordered = visibleSessionIds();
				if (!ordered.includes(sessionId)) return;
				const anchor = selectionAnchorRef.current;
				setSelectedSessionIds((previous) => {
					const next = new Set(previous);
					if (extend && anchor !== null) {
						const from = ordered.indexOf(anchor);
						const to = ordered.indexOf(sessionId);
						if (from !== -1 && to !== -1) {
							for (let index = Math.min(from, to); index <= Math.max(from, to); index += 1) next.add(ordered[index]);
							return next;
						}
					}
					if (next.has(sessionId)) next.delete(sessionId);
					else next.add(sessionId);
					return next;
				});
				selectionAnchorRef.current = sessionId;
			};
			const selectAllVisible = () => {
				const ordered = visibleSessionIds();
				setSelectedSessionIds(new Set(ordered));
				selectionAnchorRef.current = ordered.at(-1) ?? null;
			};
			const exitSelection = () => {
				setSelectionMode(false);
				setSelectedSessionIds(new Set());
				setSelectionDeleteOpen(false);
				selectionAnchorRef.current = null;
			};
			const selectionContext = (0, react.useMemo)(() => ({
				active: selectionMode,
				selectedIds: selectedSessionIds,
				toggle: toggleSessionSelection
			}), [selectionMode, selectedSessionIds]);
			const flatMemberIds = (0, react.useMemo)(() => sessionMemberIds(list), [list]);
			const orderedWorkspaces = (0, react.useMemo)(() => workspaces.map((workspace) => {
				const memberIds = workspace.sessionIds;
				const baseOrder = orderBy === "updated" ? orderByRecency(memberIds, list.byId) : reconcileManualOrder(memberIds, sessionOrderByAccount[workspace.workspaceId], list.byId, orderState);
				return {
					...workspace,
					sessionIds: pinCurrentBlank(baseOrder, currentBlank !== void 0 && memberIds.includes(currentBlank) ? currentBlank : void 0)
				};
			}), [
				currentBlank,
				list.byId,
				orderBy,
				orderState,
				sessionOrderByAccount,
				workspaces
			]);
			const orderedUngroupedSessionIds = (0, react.useMemo)(() => {
				return pinCurrentBlank(orderBy === "updated" ? orderByRecency(ungroupedMemberIds, list.byId) : reconcileManualOrder(ungroupedMemberIds, sessionOrderByAccount[""], list.byId, orderState), currentBlank !== void 0 && ungroupedMemberIds.includes(currentBlank) ? currentBlank : void 0);
			}, [
				currentBlank,
				list.byId,
				orderBy,
				orderState,
				sessionOrderByAccount,
				ungroupedMemberIds
			]);
			const orderedFlatSessionIds = (0, react.useMemo)(() => {
				return pinCurrentBlank(orderBy === "updated" ? orderByRecency(flatMemberIds, list.byId) : reconcileManualOrder(flatMemberIds, sessionOrderByAccount[FLAT_SESSION_ORDER_KEY], list.byId, orderState), currentBlank !== void 0 && flatMemberIds.includes(currentBlank) ? currentBlank : void 0);
			}, [
				currentBlank,
				flatMemberIds,
				list.byId,
				orderBy,
				orderState,
				sessionOrderByAccount
			]);
			const filteredFlatSessionIds = (0, react.useMemo)(() => {
				if (workspaceFilter === null) return orderedFlatSessionIds;
				return orderedFlatSessionIds.filter((id) => (workspaceIdBySession.get(id) ?? "") === workspaceFilter);
			}, [orderedFlatSessionIds, workspaceFilter, workspaceIdBySession]);
			const activeSessionOrders = (0, react.useMemo)(() => Object.fromEntries([
				...orderedWorkspaces.map((workspace) => [workspace.workspaceId, workspace.sessionIds]),
				["", orderedUngroupedSessionIds],
				[FLAT_SESSION_ORDER_KEY, orderedFlatSessionIds]
			]), [
				orderedFlatSessionIds,
				orderedUngroupedSessionIds,
				orderedWorkspaces
			]);
			(0, react.useEffect)(() => {
				if (workspacePhase !== "ready") return;
				actions.retainAccountKeys([
					"",
					FLAT_SESSION_ORDER_KEY,
					...workspaces.map((workspace) => workspace.workspaceId)
				]);
			}, [
				actions.retainAccountKeys,
				workspacePhase,
				workspaces
			]);
			(0, react.useEffect)(() => {
				if (list.phase !== "ready" || workspaceReady || orderBy !== "manual" || currentBlank === void 0) return;
				const changed = {};
				for (const [key, ids] of Object.entries(activeSessionOrders)) {
					if (key !== "__flat_session_order__" && workspacePhase !== "ready") continue;
					const saved = sessionOrderByAccount[key] ?? [];
					if (ids[0] !== currentBlank || saved[0] === currentBlank) continue;
					changed[key] = [currentBlank, ...saved.filter((id) => id !== currentBlank)];
				}
				if (Object.keys(changed).length > 0) actions.syncSessionOrders(changed);
			}, [
				actions.syncSessionOrders,
				activeSessionOrders,
				currentBlank,
				list.phase,
				orderBy,
				sessionOrderByAccount,
				workspacePhase,
				workspaceReady
			]);
			(0, react.useEffect)(() => {
				if (list.phase !== "ready" || !workspaceReady || orderBy !== "manual" || currentBlank === void 0) return;
				if (Object.entries(activeSessionOrders).some(([key, ids]) => ids[0] === currentBlank && sessionOrderByAccount[key]?.[0] !== currentBlank)) actions.syncSessionOrders(activeSessionOrders);
			}, [
				actions.syncSessionOrders,
				activeSessionOrders,
				currentBlank,
				list.phase,
				orderBy,
				sessionOrderByAccount,
				workspaceReady
			]);
			const saveSessionOrder = (accountKey, order) => {
				actions.setSessionOrder(accountKey, order, activeSessionOrders);
			};
			const [query, setQuery] = (0, react.useState)("");
			const [searchExpanded, setSearchExpanded] = (0, react.useState)(false);
			(0, react.useEffect)(() => {
				if (!selectionMode) return;
				setSelectedSessionIds(new Set());
				selectionAnchorRef.current = null;
			}, [query, activeTabId, groupBy, workspaceFilter, archivedFilter, groupFiltered, searchExpanded]);
			(0, react.useLayoutEffect)(() => {
				if (!selectionMode) {
					setSelectionBarBox(null);
					return;
				}
				const root = selectionRootRef.current;
				if (!root) return;
				const update = () => {
					const rect = root.getBoundingClientRect();
					setSelectionBarBox({
						left: rect.left,
						width: rect.width
					});
				};
				update();
				const observer = new ResizeObserver(update);
				observer.observe(root);
				window.addEventListener("resize", update);
				return () => {
					observer.disconnect();
					window.removeEventListener("resize", update);
				};
			}, [selectionMode]);

			const showWorkspaceFilter = wide && !searchExpanded && (activeTab !== null || groupBy === "flat");
			const showGroupToggle = wide && !searchExpanded && activeTab !== null;
			const [searchMode, setSearchMode] = (0, react.useState)("sessions");
			const [searchScope, setSearchScope] = (0, react.useState)("all");
			const [revealSessionId, setRevealSessionId] = (0, react.useState)(void 0);
			const [revealExpandFolders, setRevealExpandFolders] = (0, react.useState)(false);
			const [queuedRevealSessionId, setQueuedRevealSessionId] = (0, react.useState)(void 0);
			const [revealFolder, setRevealFolder] = (0, react.useState)(void 0);
			const normalizedQuery = sanitizeSearchQuery(query).trim();
			const searchKey = `${searchMode}:${searchScope}`;
			const searchSessionIds = (0, react.useMemo)(() => {
				if (searchScope === "all") return void 0;
				return displayWorkspaces.find((workspace) => workspace.workspaceId === searchScope)?.sessionIds ?? [];
			}, [displayWorkspaces, searchScope]);
			(0, react.useEffect)(() => {
				if (searchScope === "all") return;
				if (displayWorkspaces.some((workspace) => workspace.workspaceId === searchScope)) return;
				setSearchScope("all");
			}, [displayWorkspaces, searchScope]);
			const [remoteSearch, setRemoteSearch] = (0, react.useState)({
				query: "",
				key: "",
				status: "idle",
				items: [],
				hasMore: false
			});
			const searchRoot = (0, react.useRef)(null);
			const searchFiltersRef = (0, react.useRef)(null);
			const searchInput = (0, react.useRef)(null);
			const wsPickerOpen = shortcutState.addRequested;
			const wsPlusRef = (0, react.useRef)(null);
			const composingRef = (0, react.useRef)(false);
			const openSearchResult = (sessionId) => {
				if (archivedSessionIds.includes(sessionId)) {
					notifyArchivedNotOpenable();
					return;
				}
				setRevealExpandFolders(false);
				setRevealSessionId(sessionId);
				setQuery("");
				setSearchExpanded(false);
				open(sessionId);
			};
			const acknowledgeSessionReveal = (sessionId) => {
				setRevealSessionId((current) => current === sessionId ? void 0 : current);
			};
			const pendingSessionReveal = folderSnapshot.pendingSessionReveal;
			(0, react.useEffect)(() => {
				if (pendingSessionReveal === null || pendingSessionReveal === void 0) return;
								folderTree.settleSessionReveal();
				setRevealExpandFolders(true);
				setActiveTabId(null);
				setWorkspaceFilter(null);
				setRevealFolder(void 0);
				setQuery("");
				setSearchExpanded(false);
				const flatVisible = groupBy === "flat" || activeTab !== null || workspaceFilter !== null;
				if (flatVisible) {
					setQueuedRevealSessionId(pendingSessionReveal);
					if (groupBy === "flat") actions.setGroupBy("workspace-tree");
				} else {
					setRevealSessionId(pendingSessionReveal);
					setQueuedRevealSessionId(void 0);
				}
			}, [pendingSessionReveal, folderTree, groupBy, actions, activeTab, workspaceFilter]);
			(0, react.useEffect)(() => {
								if (groupBy === "flat" || activeTab !== null || queuedRevealSessionId === void 0) return;
				setRevealExpandFolders(true);
				setRevealSessionId(queuedRevealSessionId);
				setQueuedRevealSessionId(void 0);
			}, [groupBy, activeTab, queuedRevealSessionId]);
			const openFolderResult = (result) => {
				if (groupBy === "flat") actions.setGroupBy("workspace-tree");
				setActiveTabId(null);
				setWorkspaceFilter(null);
				setRevealFolder({
					kind: result.folderKind,
					id: result.folderId,
					workspaceId: result.workspaceId
				});
				setQuery("");
				setSearchExpanded(false);
			};
			const acknowledgeFolderReveal = () => {
				setRevealFolder(void 0);
			};
			(0, react.useEffect)(() => {
				if (normalizedQuery !== "") {
					setRevealSessionId(void 0);
					setRevealFolder(void 0);
				}
			}, [normalizedQuery]);
			const [searchOnExpand, setSearchOnExpand] = (0, react.useState)(false);
			(0, react.useEffect)(() => {
				if (wide && searchOnExpand) {
					const timer = window.setTimeout(() => {
						searchInput.current?.focus({ preventScroll: true });
						setSearchOnExpand(false);
					}, EXPAND_SLIDE_MS);
					return () => {
						window.clearTimeout(timer);
					};
				}
			}, [wide, searchOnExpand]);
			(0, react.useEffect)(() => {
				if (shortcutState.searchRequest === 0) return;
				closeAddWorkspace();
				setSearchExpanded(true);
				if (!wide) {
					setSearchOnExpand(true);
					expandSidebar();
				} else searchInput.current?.focus({ preventScroll: true });
			}, [shortcutState.searchRequest]);
			(0, react.useEffect)(() => {
				if (!wide || !searchExpanded || searchOnExpand) return;
				searchInput.current?.focus({ preventScroll: true });
			}, [
				wide,
				searchExpanded,
				searchOnExpand
			]);
			(0, react.useEffect)(() => {
				if (!wide || !searchExpanded || searchOnExpand) return;
				const onClick = (event) => {
					if (!(event.target instanceof Node) || searchRoot.current?.contains(event.target) === true) return;
					if (searchFiltersRef.current?.contains(event.target) === true) return;
					if (event.target instanceof Element && event.target.closest(".dft_searchScopeMenu") !== null) return;
					searchInput.current?.blur();
					if (normalizedQuery !== "") return;
					setSearchExpanded(false);
				};
				document.addEventListener("click", onClick);
				return () => {
					document.removeEventListener("click", onClick);
				};
			}, [
				normalizedQuery,
				wide,
				searchExpanded,
				searchOnExpand
			]);
			(0, react.useEffect)(() => {
				if (normalizedQuery === "" || searchMode === "folders") {
					setRemoteSearch({
						query: normalizedQuery,
						key: searchKey,
						status: "idle",
						items: [],
						hasMore: false
					});
					return;
				}
				const controller = new AbortController();
				setRemoteSearch({
					query: normalizedQuery,
					key: searchKey,
					status: "loading",
					items: [],
					hasMore: false
				});
				const timer = window.setTimeout(() => {
					searchSessions(normalizedQuery, {
						mode: searchMode,
						sessionIds: searchSessionIds,
						limit: searchResultLimit
					}, controller.signal).then((result) => {
						if (controller.signal.aborted) return;
						setRemoteSearch({
							query: normalizedQuery,
							key: searchKey,
							status: "ready",
							items: result.items,
							hasMore: result.hasMore
						});
					}).catch(() => {
						if (controller.signal.aborted) return;
						setRemoteSearch({
							query: normalizedQuery,
							key: searchKey,
							status: "error",
							items: [],
							hasMore: false
						});
					});
				}, SEARCH_DEBOUNCE_MS);
				return () => {
					window.clearTimeout(timer);
					controller.abort();
				};
			}, [
				normalizedQuery,
				searchKey,
				searchMode,
				searchSessionIds,
				searchResultLimit,
				searchSessions
			]);
			const [renameTarget, setRenameTarget] = (0, react.useState)(null);
			const [renameDraft, setRenameDraft] = (0, react.useState)("");
			const [renaming, setRenaming] = (0, react.useState)(false);
			const [renameError, setRenameError] = (0, react.useState)(null);
			const renameTrimmed = renameDraft.trim();
			const renameDuplicate = renameTarget !== null && renameTrimmed !== "" && workspaces.some((w) => w.workspaceId !== renameTarget.workspaceId && w.title === renameTrimmed);
			const renameBlocked = renaming || renameTrimmed === "" || renameTarget === null || renameTrimmed === renameTarget.storedTitle || renameDuplicate;
			const closeRename = () => {
				if (renaming) return;
				setRenameTarget(null);
				setRenameError(null);
			};
			const confirmRename = () => {
				if (renameBlocked) return;
				setRenaming(true);
				setRenameError(null);
				renameWorkspace(renameTarget.workspaceId, renameTrimmed).then(() => {
					setRenaming(false);
					setRenameTarget(null);
				}).catch((reason) => {
					setRenaming(false);
					setRenameError(reason instanceof Error ? reason.message : String(reason));
				});
			};
			const onSessionUnarchive = (sessionId) => {
				unarchiveSession(sessionId).catch((reason) => {
					console.warn("session unarchive rejected:", reason);
				});
			};
			const [folderDraft, setFolderDraft] = (0, react.useState)(null);
			(0, react.useEffect)(() => {
				if (folderDraft === null) return;
				const cancelEmptyDraftOnOutside = (event) => {
					const target = event.target;
					if (target instanceof Element && target.closest(".dft_draftRow, .dft_nameError")) return;
					setFolderDraft((current) => current !== null && current.value.trim() === "" ? null : current);
				};
				document.addEventListener("pointerdown", cancelEmptyDraftOnOutside, true);
				return () => document.removeEventListener("pointerdown", cancelEmptyDraftOnOutside, true);
			}, [folderDraft, setFolderDraft]);
			const [folderDelete, setFolderDelete] = (0, react.useState)(null);
			const [folderDeleting, setFolderDeleting] = (0, react.useState)(false);
			const [folderDeleteError, setFolderDeleteError] = (0, react.useState)(null);
			const [deleteTarget, setDeleteTarget] = (0, react.useState)(null);
			const [deleting, setDeleting] = (0, react.useState)(false);
			const [deleteCommittedId, setDeleteCommittedId] = (0, react.useState)(null);
			const [deleteError, setDeleteError] = (0, react.useState)(null);
			(0, react.useEffect)(() => {
				if (deleteCommittedId === null || workspaces.some((workspace) => workspace.workspaceId === deleteCommittedId)) return;
				setDeleting(false);
				setDeleteCommittedId(null);
				setDeleteTarget(null);
			}, [deleteCommittedId, workspaces]);
			const closeDelete = () => {
				if (deleting) return;
				setDeleteTarget(null);
				setDeleteError(null);
			};
			const closeFolderDelete = () => {
				if (folderDeleting) return;
				setFolderDelete(null);
				setFolderDeleteError(null);
			};
			const confirmFolderDelete = () => {
				if (folderDeleting || folderDelete === null) return;
				setFolderDeleting(true);
				setFolderDeleteError(null);
				folderTree.run({
					op: "deleteFolder",
					id: folderDelete.folder.id
				}).then(() => {
					setFolderDeleting(false);
					setFolderDelete(null);
				}).catch((error) => {
					setFolderDeleting(false);
					setFolderDeleteError(folderErrorMessage(error, t));
				});
			};
			const confirmDelete = () => {
				/* v8 ignore next -- the Modal is absent without a target and its button is disabled while deleting. */
				if (deleting || deleteTarget === null) return;
				setDeleting(true);
				setDeleteCommittedId(null);
				setDeleteError(null);
				deleteWorkspace(deleteTarget.workspaceId).then(() => {
					setDeleteCommittedId(deleteTarget.workspaceId);
				}).catch((reason) => {
					setDeleting(false);
					setDeleteError(reason instanceof Error ? reason.message : String(reason));
				});
			};
			return (0, react_jsx_runtime.jsxs)("div", {
				"data-dsh-folder-tree": "1",
				ref: selectionRootRef,
				className: clsx(WorkspaceBrowser_module_css_default.root, !wide && WorkspaceBrowser_module_css_default.rail),
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: WorkspaceBrowser_module_css_default.sectionHeader,
						children: [
							wide && !searchExpanded && visibleTabs.length > 0 && (0, react_jsx_runtime.jsx)("div", {
								className: "dft_filterTabs",
								ref: filterTabsRef,
								children: [
									(0, react_jsx_runtime.jsx)("button", {
										key: "__all",
										type: "button",
										className: "dft_filterTab dft_allTab",
										"aria-pressed": activeTab === null && workspaceFilter === null,
										"aria-label": t("tab.allAria"),
										"aria-keyshortcuts": "Escape",
										onClick: clearQuickFilters,
										children: (0, react_jsx_runtime.jsx)("span", { children: t("tab.all") })
									}),
									...visibleTabs.map((tab) => {
									const count = tabSessionIdsById[tab.id]?.length ?? 0;
									return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
										label: tab.name,
										side: "bottom",
										delayMs: 500,
										children: (0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											className: "dft_filterTab",
											ref: activeTabId === tab.id ? activeTabRef : void 0,
											"aria-pressed": activeTabId === tab.id,
											"aria-label": t("tab.aria", { name: tab.name, n: count }),
											onClick: () => setActiveTabId((current) => current === tab.id ? null : tab.id),
											children: [
												(0, react_jsx_runtime.jsx)("span", { children: tab.name }),
												count > 0 && (0, react_jsx_runtime.jsx)("span", {
													className: "dft_filterTabCount",
													children: String(count)
												})
											]
										})
									}, tab.id);
								})]
							}),
							wide && (0, react_jsx_runtime.jsx)("div", {
								className: clsx(WorkspaceBrowser_module_css_default.searchSlot, searchExpanded && WorkspaceBrowser_module_css_default.searchSlotExpanded),
								children: (0, react_jsx_runtime.jsxs)("div", {
									ref: searchRoot,
									className: clsx(WorkspaceBrowser_module_css_default.search, searchExpanded && WorkspaceBrowser_module_css_default.searchExpanded),
									onClick: () => {
										closeAddWorkspace();
										setSearchExpanded(true);
										searchInput.current?.focus();
									},
									children: [
										(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
											label: t("search"),
											shortcutKeys: searchShortcut?.keys,
											side: "bottom",
											delayMs: 500,
											disabled: searchExpanded,
											children: (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: WorkspaceBrowser_module_css_default.searchButton,
												"aria-label": t("search.sessions.aria"),
												"aria-keyshortcuts": searchShortcut?.aria,
												"aria-expanded": searchExpanded,
												onClick: () => {
													requestSearch();
												},
												children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconSearchOutlineRegular, { size: searchExpanded ? 11 : 14 })
											})
										}),
										(0, react_jsx_runtime.jsx)("input", {
											ref: searchInput,
											className: WorkspaceBrowser_module_css_default.searchInput,
											type: "text",
											placeholder: t(searchMode === "questions" ? "search.questionPlaceholder" : searchMode === "folders" ? "search.folderPlaceholder" : "search.placeholder"),
											maxLength: SEARCH_QUERY_MAX_CODE_UNITS,
											value: query,
											tabIndex: searchExpanded ? 0 : -1,
											onChange: (e) => {
												setQuery(sanitizeSearchQuery(e.target.value));
											},
											onKeyDown: (e) => {
												if (e.key !== "Escape") return;
												setQuery("");
												setSearchExpanded(false);
											}
										}),
										searchExpanded && (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: WorkspaceBrowser_module_css_default.clearButton,
											"aria-label": t("search.clear"),
											onClick: (e) => {
												e.stopPropagation();
												setQuery("");
												setSearchExpanded(false);
											},
											children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCloseFillRegular, {})
										})
									]
								})
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: clsx(WorkspaceBrowser_module_css_default.headerActions, wide && searchExpanded && WorkspaceBrowser_module_css_default.headerActionsHidden),
								children: [wide && (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
									label: t("folder.new"),
									side: "bottom",
									delayMs: 500,
									children: (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: WorkspaceBrowser_module_css_default.iconButton,
										"aria-label": t("folder.new.aria"),
										onClick: () => {
											setFolderDraft({
												mode: "create",
												parentId: null,
												value: "",
												error: null
											});
										},
										children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderOpenOutlineRegular, { size: 16 })
									})
								}), wide && (0, react_jsx_runtime.jsx)(ViewOptionsMenu, {
									groupBy,
									orderBy,
									archivedFilter,
									onGroupPick: actions.setGroupBy,
									onOrderPick: (mode) => {
										actions.setOrderBy(mode, activeSessionOrders);
									},
									onArchivedFilterPick: actions.setArchivedFilter,
									onManageTabs: () => setTabSettingsOpen(true),
									selectionActive: selectionMode,
									onStartSelection: () => {
										if (selectionMode) exitSelection();
										else {
											setSelectedSessionIds(new Set());
											selectionAnchorRef.current = null;
											setSelectionMode(true);
										}
									},
									t
								}), directoryFlowAvailable && (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
									label: t("workspace.add"),
									shortcutKeys: addShortcut?.keys,
									side: "bottom",
									delayMs: 500,
									children: (0, react_jsx_runtime.jsx)("button", {
										ref: wsPlusRef,
										type: "button",
										className: WorkspaceBrowser_module_css_default.iconButton,
										"aria-label": t("workspace.add"),
										"aria-keyshortcuts": addShortcut?.aria,
										onClick: () => {
											requestAddWorkspace();
										},
										children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconProjectAddOutlineRegular, { size: wide ? 16 : 18 })
									})
								})]
							}),
							(0, react_jsx_runtime.jsx)(WorkspacePickFlow, {
								t,
								open: wsPickerOpen,
								anchorRef: wsPlusRef,
								useWorkspaces,
								createWorkspace,
								useDirectoryFlow,
								renderDirectoryFlow: (owner) => renderSlot("dsh-folder-tree.directoryFlow", owner),
								addOnly: true,
								onBusyChange: setDirectoryBusy,
								side: "right",
								onPick: (workspaceId) => {
									closeAddWorkspace();
									startSession(workspaceId, { clearPreviousDraft: false });
								},
								onClose: () => {
									closeAddWorkspace();
								}
							})
						]
					}),
					!wide && (0, react_jsx_runtime.jsx)("div", {
						className: WorkspaceBrowser_module_css_default.search,
						children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
							label: t("search"),
							shortcutKeys: searchShortcut?.keys,
							children: (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: WorkspaceBrowser_module_css_default.searchButton,
								"aria-label": t("search.sessions.aria"),
								"aria-keyshortcuts": searchShortcut?.aria,
								onClick: () => {
									requestSearch();
								},
								children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconSearchOutlineRegular, { size: 18 })
							})
						})
					}),
					wide && searchExpanded && (0, react_jsx_runtime.jsx)(SearchFilters, {
						rootRef: searchFiltersRef,
						workspaces: displayWorkspaces,
						scope: searchScope,
						onScope: setSearchScope,
						mode: searchMode,
						onMode: setSearchMode,
						t
					}),
					(0, react_jsx_runtime.jsx)(SessionSelectionContext.Provider, {
						value: selectionContext,
						children: (0, react_jsx_runtime.jsx)("div", {
							className: clsx(WorkspaceBrowser_module_css_default.listArea, selectionMode && "dft_selectionActive"),
							children: [showWorkspaceFilter && (0, react_jsx_runtime.jsxs)("div", {
							className: "dft_workspaceFilterBar",
							children: [(0, react_jsx_runtime.jsx)(WorkspaceFilterMenu, {
								workspaces: workspaceFilterOptions.workspaces,
								hasUngrouped: workspaceFilterOptions.hasUngrouped,
								value: workspaceFilter,
								onChange: setWorkspaceFilter,
								t
							}), showGroupToggle && (0, react_jsx_runtime.jsx)(QuickGroupToggle, {
								grouped: groupFiltered,
								onChange: setGroupFiltered,
								t
							})]
						}), wide && (normalizedQuery !== "" ? (0, react_jsx_runtime.jsx)(SearchResults, {
							usePanelInfo,
							useSessions,
							useSessionStatus,
							open: openSearchResult,
							onOpenFolder: openFolderResult,
							onUnarchive: onSessionUnarchive,
							onClear: () => {
								setQuery("");
							},
							workspaces: displayWorkspaces,
							scopeSessionIds: searchSessionIds,
							scopeWorkspaceId: searchScope,
							folderState,
							archivedSessionIds,
							archivedFilter,
							query: normalizedQuery,
							mode: searchMode,
							searchKey,
							remote: remoteSearch,
							resultLimit: searchResultLimit,
							t
						}) : coloredOnly ? (0, react_jsx_runtime.jsx)(groupFiltered ? GroupedFilterList : FlatList, {
							usePanelInfo,
							list,
							sessionIds: coloredSessionIds,
							rowState: filterRowState,
							onLeaveArchivedOnly: leaveArchivedOnly,
							colored: true,
							workspaceFiltered: workspaceFilter !== null,
							onShowAll: clearQuickFilters,
							workspaceReady,
							animationResetKey: "colored",
							useSessionStatus,
							open: guardedOpen,
							onSessionRenameRequest: requestSessionRename,
							renderSlot,
							setSessionOrder: saveSessionOrder,
							revealSessionId,
							onSessionRevealed: acknowledgeSessionReveal,
							sessionColors: folderState?.sessionColors,
							workspaceTitles: workspaceTitleBySession,
							workspaceIds: workspaceIdBySession,
							onStartSession: startSessionFromGroup,
							newShortcut,
							draggable: false,
							t
						}) : attentionOnly ? (0, react_jsx_runtime.jsx)(groupFiltered ? GroupedFilterList : FlatList, {
							usePanelInfo,
							list,
							sessionIds: attentionSessionIds,
							rowState: filterRowState,
							onLeaveArchivedOnly: leaveArchivedOnly,
							attention: true,
							workspaceFiltered: workspaceFilter !== null,
							onShowAll: clearQuickFilters,
							workspaceReady,
							animationResetKey: "attention",
							useSessionStatus,
							open: guardedOpen,
							onSessionRenameRequest: requestSessionRename,
							renderSlot,
							setSessionOrder: saveSessionOrder,
							revealSessionId,
							onSessionRevealed: acknowledgeSessionReveal,
							sessionColors: folderState?.sessionColors,
							workspaceTitles: workspaceTitleBySession,
							workspaceIds: workspaceIdBySession,
							onStartSession: startSessionFromGroup,
							newShortcut,
							draggable: false,
							t
						}) : todayOnly ? (0, react_jsx_runtime.jsx)(groupFiltered ? GroupedFilterList : FlatList, {
							usePanelInfo,
							list,
							sessionIds: todaySessionIds,
							rowState: filterRowState,
							onLeaveArchivedOnly: leaveArchivedOnly,
							today: true,
							workspaceFiltered: workspaceFilter !== null,
							onShowAll: clearQuickFilters,
							workspaceReady,
							animationResetKey: "today",
							useSessionStatus,
							open: guardedOpen,
							onSessionRenameRequest: requestSessionRename,
							renderSlot,
							setSessionOrder: saveSessionOrder,
							revealSessionId,
							onSessionRevealed: acknowledgeSessionReveal,
							sessionColors: folderState?.sessionColors,
							workspaceTitles: workspaceTitleBySession,
							workspaceIds: workspaceIdBySession,
							onStartSession: startSessionFromGroup,
							newShortcut,
							draggable: false,
							t
						}) : activeTab !== null ? (0, react_jsx_runtime.jsx)(groupFiltered ? GroupedFilterList : FlatList, {
							usePanelInfo,
							list,
							sessionIds: activeTabSessionIds,
							rowState: filterRowState,
							onLeaveArchivedOnly: leaveArchivedOnly,
							tabFiltered: true,
							workspaceFiltered: workspaceFilter !== null,
							onShowAll: clearQuickFilters,
							workspaceReady,
							animationResetKey: "tab",
							useSessionStatus,
							open: guardedOpen,
							onSessionRenameRequest: requestSessionRename,
							renderSlot,
							setSessionOrder: saveSessionOrder,
							revealSessionId,
							onSessionRevealed: acknowledgeSessionReveal,
							sessionColors: folderState?.sessionColors,
							workspaceTitles: workspaceTitleBySession,
							workspaceIds: workspaceIdBySession,
							onStartSession: startSessionFromGroup,
							newShortcut,
							draggable: false,
							t
						}) : groupBy === "flat" ? (0, react_jsx_runtime.jsx)(FlatList, {
							usePanelInfo,
							list,
							sessionIds: filteredFlatSessionIds,
							rowState,
							onLeaveArchivedOnly: leaveArchivedOnly,
							workspaceFiltered: workspaceFilter !== null,
							onShowAll: () => {
								setWorkspaceFilter(null);
							},
							workspaceReady,
							animationResetKey: `${groupBy}/${orderBy}/${archivedFilter}`,
							useSessionStatus,
							open: guardedOpen,
							onSessionRenameRequest: requestSessionRename,
							renderSlot,
							setSessionOrder: saveSessionOrder,
							revealSessionId,
							onSessionRevealed: acknowledgeSessionReveal,
							sessionColors: folderState?.sessionColors,
							t
						}) : (0, react_jsx_runtime.jsx)(SessionTree, {
							usePanelInfo,
							list,
							shortcuts,
							useSessionStatus,
							onSessionRenameRequest: requestSessionRename,
							renderSlot,
							workspaces: orderedWorkspaces,
							ungroupedSessionIds: orderedUngroupedSessionIds,
							workspaceReady,
							nestWorkspaces: groupBy === "workspace-tree",
							animationResetKey: `${groupBy}/${orderBy}/${archivedFilter}`,
							groupExpansion,
							setGroupExpanded: actions.setGroupExpanded,
							setSessionOrder: saveSessionOrder,
							rowState,
							onLeaveArchivedOnly: leaveArchivedOnly,
							startSession,
							getCurrentSession,
							open: guardedOpen,
							insertWorkspaceBefore,
							revealSessionId,
							revealExpandFolders,
							onSessionRevealed: acknowledgeSessionReveal,
							revealFolder,
							onFolderRevealed: acknowledgeFolderReveal,
							home,
							t,
							folderTree,
							currentBlankId: currentBlank ?? null,
							folderDraft,
							setFolderDraft,
							onFolderDeleteRequest: (target) => {
								setFolderDelete(target);
								setFolderDeleteError(null);
							},
							onRenameRequest: (workspaceId, displayTitle) => {
								setRenameTarget({
									workspaceId,
									storedTitle: storedWorkspaces.find((w) => w.workspaceId === workspaceId)?.title ?? displayTitle
								});
								setRenameDraft(displayTitle);
								setRenameError(null);
							},
							onDeleteRequest: (workspaceId, title) => {
								setDeleteTarget({
									workspaceId,
									title
								});
								setDeleteError(null);
							}
						})),
						selectionMode && selectedSessionIds.size > 0 && (0, react_jsx_runtime.jsx)(SelectionBar, {
							count: selectedSessionIds.size,
							onSelectAll: selectAllVisible,
							onDelete: () => {
								setSelectionDeleteOpen(true);
							},
							onExit: exitSelection,
							style: selectionBarBox ? {
								left: selectionBarBox.left,
								width: selectionBarBox.width
							} : void 0,
							t
						})
					]
				})
				}),
					(0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
						open: folderDelete !== null,
						onClose: closeFolderDelete,
						closeLabel: t("close"),
						title: t("folder.delete.title"),
						footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "outline",
							disabled: folderDeleting,
							onClick: closeFolderDelete,
							children: t("folder.delete.cancel")
						}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "primary",
							className: WorkspaceBrowser_module_css_default.deleteAction,
							disabled: folderDeleting,
							onClick: confirmFolderDelete,
							children: t("folder.delete.ok")
						})] }),
						children: [folderDelete !== null && (0, react_jsx_runtime.jsx)("div", {
							className: WorkspaceBrowser_module_css_default.deleteStatus,
							children: t("folder.delete.body", {
								name: folderDelete.folder.name,
								folders: folderDelete.folders,
								workspaces: folderDelete.workspaces
							})
						}), folderDeleteError !== null && (0, react_jsx_runtime.jsx)("div", {
							className: WorkspaceBrowser_module_css_default.renameError,
							role: "alert",
							children: folderDeleteError
						})]
					}),
					(0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
						open: renameTarget !== null,
						onClose: closeRename,
						closeLabel: t("close"),
						title: t("rename.workspace.title"),
						footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "outline",
							disabled: renaming,
							onClick: closeRename,
							children: t("cancel")
						}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "primary",
							disabled: renameBlocked,
							onClick: confirmRename,
							children: t("rename")
						})] }),
						children: [
							(0, react_jsx_runtime.jsx)("input", {
								className: WorkspaceBrowser_module_css_default.renameInput,
								value: renameDraft,
								"aria-label": t("field.workspaceName"),
								"data-modal-autofocus": true,
								disabled: renaming,
								onFocus: (e) => {
									e.target.select();
								},
								onChange: (e) => {
									setRenameDraft(e.target.value);
									setRenameError(null);
								},
								onCompositionStart: () => {
									composingRef.current = true;
								},
								onCompositionEnd: () => {
									composingRef.current = false;
								},
								onKeyDown: (e) => {
									if (e.key === "Enter" && !composingRef.current) {
										e.preventDefault();
										confirmRename();
									}
								}
							}),
							renameDuplicate && (0, react_jsx_runtime.jsx)("div", {
								className: WorkspaceBrowser_module_css_default.renameError,
								role: "alert",
								children: t("conflict.named", { name: renameTrimmed })
							}),
							renameError !== null && (0, react_jsx_runtime.jsx)("div", {
								className: WorkspaceBrowser_module_css_default.renameError,
								role: "alert",
								children: renameError
							})
						]
					}),
					(0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
						open: deleteTarget !== null,
						onClose: closeDelete,
						closeLabel: t("close"),
						title: t("delete.workspace"),
						...deleteTarget === null ? {} : { description: t("delete.desc", { name: deleteTarget.title }) },
						footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "outline",
							disabled: deleting,
							onClick: closeDelete,
							children: t("cancel")
						}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "outline",
							className: WorkspaceBrowser_module_css_default.deleteAction,
							disabled: deleting,
							onClick: confirmDelete,
							children: t("delete.workspace")
						})] }),
						children: [deleting && (0, react_jsx_runtime.jsx)("div", {
							className: WorkspaceBrowser_module_css_default.deleteStatus,
							role: "status",
							children: t("delete.pending")
						}), deleteError !== null && (0, react_jsx_runtime.jsx)("div", {
							className: WorkspaceBrowser_module_css_default.renameError,
							role: "alert",
							children: deleteError
						})]
					}),
					(0, react_jsx_runtime.jsx)(TabSettingsDialog, {
						open: tabSettingsOpen,
						tabs,
						workspaces: displayWorkspaces.map((workspace) => ({ id: workspace.workspaceId, label: workspace.title })),
						folders: (folderState?.sessionFolders ?? []).map((folder) => ({ id: folder.id, label: folder.name, workspaceId: folder.workspaceId })),
						onClose: () => setTabSettingsOpen(false),
						onSave: (next) => {
							setTabs(next);
							writeTabs(next);
						},
						t
					}),
					folderSnapshot.pendingWorkspaceMove !== null && (0, react_jsx_runtime.jsx)(MoveSessionWorkspaceDialog, {
						sessionId: folderSnapshot.pendingWorkspaceMove,
						workspaces,
						onClose: () => folderTree.settleWorkspaceMove(),
						onPick: (workspaceId) => folderTree.moveToWorkspace(folderSnapshot.pendingWorkspaceMove, workspaceId).then(() => {
							folderTree.refresh();
							folderTree.settleWorkspaceMove();
						}),
						t
					}),
					folderSnapshot.pendingSessionDelete !== null && (0, react_jsx_runtime.jsx)(DeleteSessionForm, {
						sessionId: folderSnapshot.pendingSessionDelete,
						deleteSession: (sessionId) => folderTree.deleteSession(sessionId),
						onSettle: () => folderTree.settleSessionDelete(),
						t
					}),
					selectionDeleteOpen && (0, react_jsx_runtime.jsx)(DeleteSelectedSessionsForm, {
						sessionIds: [...selectedSessionIds],
						deleteSession: (sessionId) => folderTree.deleteSession(sessionId),
						onClose: () => setSelectionDeleteOpen(false),
						onDone: () => {
							setSelectionDeleteOpen(false);
							exitSelection();
						},
						t
					})
				]
			});
		}
		//#endregion
		//#region lib/types/client/session-actions/ArchiveSession.js
		/**
		* The archive action: a `dsh-folder-tree.session.menu.item` row and a
		* `dsh-folder-tree.session.row.action` button over one injected behavior,
		* plus the `shell.overlay` dialog that confirms stopping a Session's running
		* work before archiving it. The same entries restore an archived row; the
		* notice a successful archive raises and the diagnostics for Host rejections
		* live in the injected callbacks, not here.
		*/
		/**
		* Menu row (order 400): archive, or restore an archived row.
		* @param props - owner share, the archive share, and the menu open state.
		* @returns the row.
		*/
		function ArchiveSessionMenuItem({ sessionId, useArchived, useMenuOpenState, useShortcuts, archiveSession, unarchiveSession, t }) {
			const [, setMenuOpen] = useMenuOpenState();
			const shortcut = useShortcuts((rows) => rows.find((row) => row.id === "session.archive"));
			const archived = useArchived((set) => set.has(sessionId));
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				shortcut: archived ? void 0 : shortcut,
				icon: archived ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconUnarchiveOutlineRegular, { size: 14 }) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconArchiveOutlineRegular, { size: 14 }),
				onSelect: () => {
					setMenuOpen(false);
					(archived ? unarchiveSession : archiveSession)(sessionId);
				},
				children: t(archived ? "menu.unarchiveSession" : "menu.archiveSession")
			});
		}
		/**
		* Hover button (order 100): archive, or restore an archived row.
		* @param props - owner share and the archive share.
		* @returns the button.
		*/
		function ArchiveSessionRowButton({ sessionId, useArchived, archiveSession, unarchiveSession, t }) {
			const archived = useArchived((set) => set.has(sessionId));
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
				label: t(archived ? "actions.unarchive" : "actions.archive"),
				side: "bottom",
				align: "end",
				delayMs: 500,
				portal: true,
				children: (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: Rows_module_css_default.iconButton,
					"aria-label": t(archived ? "menu.unarchiveSession" : "menu.archiveSession"),
					onClick: () => {
						(archived ? unarchiveSession : archiveSession)(sessionId);
					},
					children: archived ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconUnarchiveOutlineRegular, { size: 14 }) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconArchiveOutlineRegular, { size: 14 })
				})
			});
		}
		/**
		* The `shell.overlay` entry: nothing while no confirmation is pending,
		* otherwise one dialog per request (keyed by the Session). Confirming asks
		* the Host to stop the listed work and archive; cancelling leaves the
		* Session running and visible.
		* @param props - the request hook, its settlement, the stop-and-archive hop, and the locale seat.
		* @returns the open dialog, or null.
		*/
		function SessionArchiveConfirmDialog({ useArchiveRequest, settleSessionArchive, stopAndArchiveSession, t }) {
			const request = useArchiveRequest((pending) => pending);
			if (request === null) return null;
			return (0, react_jsx_runtime.jsx)(ArchiveConfirmForm, {
				request,
				stopAndArchiveSession,
				onSettle: settleSessionArchive,
				t
			}, request.sessionId);
		}
		/** One request's dialog: in-flight and error state die with it. */
		function ArchiveConfirmForm({ request, stopAndArchiveSession, onSettle, t }) {
			const [archiving, setArchiving] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const close = () => {
				if (archiving) return;
				onSettle();
			};
			const confirm = () => {
				setArchiving(true);
				setError(null);
				stopAndArchiveSession(request.sessionId).then(() => {
					setArchiving(false);
					onSettle();
				}).catch((reason) => {
					setArchiving(false);
					setError(reason instanceof Error ? reason.message : String(reason));
				});
			};
			return (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
				open: true,
				onClose: close,
				closeLabel: t("close"),
				title: t("archive.confirm.title"),
				description: t("archive.confirm.desc", { title: request.displayTitle }),
				footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "outline",
					disabled: archiving,
					onClick: close,
					children: t("cancel")
				}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "outline",
					className: WorkspaceBrowser_module_css_default.deleteAction,
					disabled: archiving,
					onClick: confirm,
					children: t("archive.confirm.action")
				})] }),
				children: [
					(0, react_jsx_runtime.jsx)("ul", {
						className: WorkspaceBrowser_module_css_default.archiveActivity,
						"aria-label": t("archive.confirm.activity"),
						children: request.activity.map((entry, index) => (0, react_jsx_runtime.jsx)("li", { children: activityLine(entry, t) }, `${entry.kind}-${String(index)}`))
					}),
					archiving && (0, react_jsx_runtime.jsx)("div", {
						className: WorkspaceBrowser_module_css_default.deleteStatus,
						role: "status",
						children: t("archive.confirm.pending")
					}),
					error !== null && (0, react_jsx_runtime.jsx)("div", {
						className: WorkspaceBrowser_module_css_default.renameError,
						role: "alert",
						children: error
					})
				]
			});
		}
		/**
		* One family's line: its count and the items' labels (ids when a family
		* carries no label). A family this dictionary does not know — a provider
		* merged into the kind map — falls through to the generic line.
		*/
		function activityLine(entry, t) {
			const items = entry.items ?? [];
			const n = items.length;
			const names = items.map((item) => item.label ?? item.id).join(t("archive.confirm.listSeparator"));
			const plural = n === 1 ? "one" : "other";
			switch (entry.kind) {
				case "turn": return t("archive.confirm.turn");
				case "subagent": return t(`archive.confirm.subagents.${plural}`, {
					n,
					names
				});
				case "job": return t(`archive.confirm.jobs.${plural}`, {
					n,
					names
				});
				case "schedule": return t(`archive.confirm.schedules.${plural}`, {
					n,
					names
				});
				default: return t(`archive.confirm.other.${plural}`, {
					kind: entry.kind,
					n
				});
			}
		}
		//#endregion
		//#region lib/types/client/session-actions/derived.js
		/**
		* Project one observable into another, recomputing only when the source
		* snapshot changes identity, so consumers that select from the projection
		* (a Set lookup per row) never rebuild it per read.
		* @param source - the observable to project.
		* @param project - pure projection of one source snapshot.
		* @returns the projected observable, subscribing through the source.
		*/
		function derive(source, project) {
			let seen;
			let value;
			return {
				getSnapshot: () => {
					const snapshot = source.getSnapshot();
					if (value === void 0 || snapshot !== seen) {
						seen = snapshot;
						value = project(snapshot);
					}
					return value;
				},
				subscribe: (listener) => source.subscribe(listener)
			};
		}
		//#endregion
		//#region lib/types/client/session-actions/ForkSession.js
		/** The fork action: one `dsh-folder-tree.session.menu.item` row. */
		/**
		* Menu row (order 300): fork at the Session's last completed turn; the child
		* arrives through the Host list beside its source. Absent when the access
		* snapshot excludes `session/fork` for this Session.
		* @param props - owner share, menu open state, access Hook, and the fork share.
		* @returns the row, or nothing when the caller may not fork this Session.
		*/
		function ForkSessionMenuItem({ sessionId, useMenuOpenState, useShortcuts, useSessionAccess, forkSession, t }) {
			const [, setMenuOpen] = useMenuOpenState();
			const shortcut = useShortcuts((rows) => rows.find((row) => row.id === "session.fork"));
			if (!useSessionAccess(sessionId, "session/fork")) return null;
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				shortcut,
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconBranchOutlineRegular, {}),
				onSelect: () => {
					setMenuOpen(false);
					forkSession(sessionId);
				},
				children: t("menu.fork")
			});
		}
		//#endregion
		//#region lib/types/client/session-actions/PinSession.js
		/**
		* The pin action: a `dsh-folder-tree.session.menu.item` row and a
		* `dsh-folder-tree.session.row.action` button over one injected behavior.
		* Pin and archive are mutually exclusive on the Host, so the action reads both
		* sets and does not offer itself on an archived row; what a pin does beyond
		* the Host call (fronting the Session in its saved orders, the failure
		* notice) lives in the injected callbacks, not here.
		*/
		/** The row's pin and archive membership, one Set lookup each. */
		function usePinState({ sessionId, usePinned, useArchived }) {
			return {
				pinned: usePinned((pinned) => pinned.has(sessionId)),
				archived: useArchived((archived) => archived.has(sessionId))
			};
		}
		/**
		* Menu row (order 100): pin or unpin by the row's current state; absent on archived rows.
		* @param props - owner share, the pin share, and the menu open state.
		* @returns the row, or null for an archived Session.
		*/
		function PinSessionMenuItem(props) {
			const { sessionId, useMenuOpenState, pinSession, unpinSession, t } = props;
			const [, setMenuOpen] = useMenuOpenState();
			const { pinned, archived } = usePinState(props);
			if (archived) return null;
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				icon: pinned ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconPinFillRegular, {}) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconPinOutlineRegular, {}),
				onSelect: () => {
					setMenuOpen(false);
					(pinned ? unpinSession : pinSession)(sessionId);
				},
				children: t(pinned ? "menu.unpinSession" : "menu.pinSession")
			});
		}
		/**
		* Menu row: opens the session colour panel for this row.
		* @param props - owner share, the menu open state, and the colour request.
		* @returns the row.
		*/
		function SessionColorMenuItem(props) {
			const { sessionId, useMenuOpenState, requestSessionColor, sessionColor, t } = props;
			const [, setMenuOpen] = useMenuOpenState();
			const color = sessionColor(sessionId);
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				icon: (0, react_jsx_runtime.jsx)("span", {
					className: color === null || color === void 0 ? "dft_colorSwatchNone" : "dft_colorSwatchDot",
					style: color === null || color === void 0 ? void 0 : { "--dft-dot": color }
				}),
				onSelect: () => {
					setMenuOpen(false);
					requestSessionColor(sessionId);
				},
				children: t("folder.color")
			});
		}
		/**
		* Hover button (order 200, rightmost: it lands where the rest-state pin marker sits); absent on archived rows.
		* @param props - owner share and the pin share.
		* @returns the button, or null for an archived Session.
		*/
		function PinSessionRowButton(props) {
			const { sessionId, pinSession, unpinSession, t } = props;
			const { pinned, archived } = usePinState(props);
			if (archived) return null;
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
				label: t(pinned ? "actions.unpin" : "actions.pin"),
				side: "bottom",
				align: "end",
				delayMs: 500,
				portal: true,
				children: (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: Rows_module_css_default.iconButton,
					"aria-label": t(pinned ? "menu.unpinSession" : "menu.pinSession"),
					onClick: () => {
						(pinned ? unpinSession : pinSession)(sessionId);
					},
					children: pinned ? (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconPinFillRegular, { size: 14 }) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconPinOutlineRegular, { size: 14 })
				})
			});
		}
		//#endregion
		//#region lib/types/client/session-actions/RenameSession.js
		/**
		* The rename action: a `dsh-folder-tree.session.menu.item` row that raises
		* the rename request, and the `shell.overlay` dialog entry that answers it.
		* The dialog lives outside the row menu because the row unmounts with the
		* menu; the browser raises the same request from a title double-click.
		*/
		/**
		* Menu row (order 200): ask for the rename dialog, seeded with the row's current title.
		* @param props - owner share, menu open state, and the rename share.
		* @returns the row.
		*/
		function RenameSessionMenuItem({ sessionId, displayTitle, useMenuOpenState, useShortcuts, requestSessionRename, t }) {
			const [, setMenuOpen] = useMenuOpenState();
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				shortcut: useShortcuts((rows) => rows.find((row) => row.id === "session.rename")),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconEditOutlineRegular, {}),
				onSelect: () => {
					setMenuOpen(false);
					requestSessionRename(sessionId, displayTitle);
				},
				children: t("rename")
			});
		}
		/**
		* The `shell.overlay` entry: nothing while no rename is requested, otherwise
		* one dialog per request (keyed by the Session, so a new request starts a
		* fresh draft). Sessions have no client-side name-conflict rule (the host
		* normalizes), and unlike Workspace rename an unchanged title is NOT
		* blocked. An unnamed Session starts with an empty draft and requires a name.
		* @param props - the request hook, its settlement, the rename hop, and the locale seat.
		* @returns the open dialog, or null.
		*/
		function SessionRenameDialog({ useRenameRequest, settleSessionRename, renameSession, t }) {
			const request = useRenameRequest((pending) => pending);
			if (request === null) return null;
			return (0, react_jsx_runtime.jsx)(RenameForm, {
				request,
				renameSession,
				onSettle: settleSessionRename,
				t
			}, request.sessionId);
		}
		/** One request's dialog: the draft seeds from the request on mount; in-flight and error state die with it. */
		function RenameForm({ request, renameSession, onSettle, t }) {
			const [draft, setDraft] = (0, react.useState)(request.currentTitle);
			const [renaming, setRenaming] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const composingRef = (0, react.useRef)(false);
			const trimmed = draft.trim();
			const blocked = renaming || trimmed === "";
			const close = () => {
				if (renaming) return;
				onSettle();
			};
			const confirm = () => {
				if (blocked) return;
				setRenaming(true);
				setError(null);
				renameSession(request.sessionId, trimmed).then(() => {
					setRenaming(false);
					onSettle();
				}).catch((reason) => {
					setRenaming(false);
					setError(reason instanceof Error ? reason.message : String(reason));
				});
			};
			return (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
				open: true,
				onClose: close,
				closeLabel: t("close"),
				title: t("rename.session.title"),
				footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "outline",
					disabled: renaming,
					onClick: close,
					children: t("cancel")
				}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "primary",
					disabled: blocked,
					onClick: confirm,
					children: t("rename")
				})] }),
				children: [(0, react_jsx_runtime.jsx)("input", {
					className: WorkspaceBrowser_module_css_default.renameInput,
					value: draft,
					"aria-label": t("field.sessionName"),
					"data-modal-autofocus": true,
					disabled: renaming,
					onFocus: (e) => {
						e.target.select();
					},
					onChange: (e) => {
						setDraft(e.target.value);
						setError(null);
					},
					onCompositionStart: () => {
						composingRef.current = true;
					},
					onCompositionEnd: () => {
						composingRef.current = false;
					},
					onKeyDown: (e) => {
						if (e.key === "Enter" && !composingRef.current) {
							e.preventDefault();
							confirm();
						}
					}
				}), error !== null && (0, react_jsx_runtime.jsx)("div", {
					className: WorkspaceBrowser_module_css_default.renameError,
					role: "alert",
					children: error
				})]
			});
		}
		//#endregion
		//#region lib/types/client/session-actions/RowActionToast.js
		/**
		* Dispatch the current notice without interpreting its business payload.
		* @param props - Current notice, dismissal, and the declared keyed renderer.
		* @returns The selected notice presentation, or nothing.
		*/
		function RowActionToast({ useToast, dismissToast, renderSlot }) {
			const notice = useToast((current) => current);
			if (notice === null) return null;
			return renderSlot("dsh-folder-tree.toast", {
				...notice,
				dismissToast
			}, { entryKey: notice.kind });
		}
		//#endregion
		//#region lib/types/client/toast/Toast.js
		/** One presentation Factory and the adapters for keyed Workspace notices. */
		/**
		* Render one notice using the shared Factory.
		* @param props - Keyed payload, injected display mapping, locale, and Factory renderer.
		* @returns The shared Toast occurrence.
		*/
		function ToastEntry(props) {
			const { dismissToast, display, t, renderFactorySlot, seq } = props;
			return renderFactorySlot("dsh-folder-tree.toast.content", {
				...display(props, t, dismissToast),
				seq,
				onDone: dismissToast
			});
		}
		/**
		* Keep the archive filter action reactive without subscribing unrelated notices.
		* @param props - Archive notice, display mapping, and the existing viewing store.
		* @returns The shared Toast occurrence with its current actions.
		*/
		function ArchiveToastEntry(props) {
			const { dismissToast, display, filterAction, useStore, t, renderFactorySlot, seq } = props;
			const archivedVisible = useStore((state) => (state.archivedFilter ?? "default") !== "default");
			const fields = display(props, t, dismissToast);
			return renderFactorySlot("dsh-folder-tree.toast.content", {
				...fields,
				actions: [...fields.actions ?? [], ...archivedVisible ? [] : [filterAction(t, dismissToast)]],
				seq,
				onDone: dismissToast
			});
		}
		/**
		* Present plain display data with the shared primitive's timing and portal.
		* @param props - Localized display fields, display identity, and dismissal.
		* @returns One Toast, remounted only for a new display identity.
		*/
		function WorkspaceToast({ seq, text, tone, holdMs, actions, onDone }) {
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Toast, {
				text,
				onDone,
				...tone === "success" ? { tone: "success" } : {},
				...tone === "warning" ? { icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconWarningOutlineRegular, {}) } : {},
				...holdMs === void 0 ? {} : { holdMs },
				...actions === void 0 ? {} : { actions }
			}, seq);
		}
		//#endregion
		//#region lib/types/client/toast/register.js
		/** Register notice presentations with their business-owned display fields and actions.
		* @param ctx - Workspace plugin context.
		* @param viewStore - Viewing store, read only by archive notices.
		* @param actions - Archive and source-opening callbacks.
		*/
		function registerToasts(ctx, viewStore, actions) {
			const archiveFilterAction = (t, dismiss) => ({
				prefix: t("toast.archivedOr"),
				label: t("toast.archivedFilter"),
				onClick: () => {
					dismiss();
					actions.showArchived();
				}
			});
			ctx.slots.registerFactory({
				name: "dsh-folder-tree.toast.content",
				scope: "root"
			}, WorkspaceToast);
			ctx.slots.inject("dsh-folder-tree.toast", function* () {
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "sessionIdCopied",
					locale: "workspace",
					inject: () => ({ display: (_notice, t) => ({
						text: t("toast.sessionIdCopied"),
						tone: "success"
					}) })
				}, ToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "sessionIdCopyFailed",
					locale: "workspace",
					inject: () => ({ display: (_notice, t) => ({
						text: t("toast.sessionIdCopyFailed"),
						tone: "warning"
					}) })
				}, ToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "pinFailed",
					locale: "workspace",
					inject: () => ({ display: (_notice, t) => ({
						text: t("toast.pinFailed"),
						tone: "warning"
					}) })
				}, ToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "unpinFailed",
					locale: "workspace",
					inject: () => ({ display: (_notice, t) => ({
						text: t("toast.unpinFailed"),
						tone: "warning"
					}) })
				}, ToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "archivedNotOpenable",
					locale: "workspace",
					inject: () => ({ display: (_notice, t) => ({
						text: t("toast.archivedNotOpenable"),
						tone: "warning"
					}) })
				}, ToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "defaultWorkspaceFailed",
					locale: "workspace",
					inject: () => ({ display: (_notice, t) => ({
						text: t("defaultWorkspace.failed"),
						tone: "warning"
					}) })
				}, ToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "shortcutForkFailed",
					locale: "workspace",
					inject: () => ({ display: (notice, t) => ({
						text: t(notice.reason === "unavailable" ? "shortcut.noCompletedTurn" : "shortcut.forkFailed"),
						tone: "plain"
					}) })
				}, ToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "createFailed",
					locale: "workspace",
					inject: () => ({ display: (notice, t) => ({
						text: t("toast.createFailed", { message: notice.message }),
						tone: "warning",
						holdMs: 6e3
					}) })
				}, ToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "forkRequiresOpen",
					locale: "workspace",
					inject: () => ({ display: (notice, t, dismiss) => ({
						text: t("toast.forkRequiresOpen"),
						tone: "warning",
						holdMs: 6e3,
						actions: [{
							label: t("toast.openForkSource"),
							onClick: () => {
								dismiss();
								actions.openForkSource(notice.sessionId);
							}
						}]
					}) })
				}, ToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "archived",
					locale: "workspace",
					store: viewStore,
					inject: () => ({
						display: (notice, t, dismiss) => ({
							text: t("toast.archived"),
							tone: "success",
							holdMs: 6e3,
							actions: [{
								label: t("toast.archivedUndo"),
								onClick: () => {
									dismiss();
									actions.undoArchive(notice.sessionId);
								}
							}]
						}),
						filterAction: archiveFilterAction
					})
				}, ArchiveToastEntry);
				yield ctx.slots.register({
					name: "dsh-folder-tree.toast",
					key: "stoppedAndArchived",
					locale: "workspace",
					store: viewStore,
					inject: () => ({
						display: (notice, t, dismiss) => ({
							text: t("toast.stoppedAndArchived"),
							tone: "success",
							holdMs: 6e3,
							actions: [{
								label: t("toast.archivedUndo"),
								onClick: () => {
									dismiss();
									actions.undoArchive(notice.sessionId);
								}
							}]
						}),
						filterAction: archiveFilterAction
					})
				}, ArchiveToastEntry);
			});
		}
		//#endregion
		//#region lib/types/client/session-actions/SessionId.js
		/** Copy the row's Session ID without opening its history. */
		/**
		* Copy the complete ID after dismissing the row menu.
		* @param props - Row identity, menu dismissal, clipboard action, and locale.
		* @returns The final built-in menu item.
		*/
		function MoveSessionToWorkspaceMenuItem({ sessionId, useMenuOpenState, requestWorkspaceMove, t }) {
			const [, setMenuOpen] = useMenuOpenState();
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconWorkspaceTreeOutlineRegular, {}),
				onSelect: () => {
					setMenuOpen(false);
					requestWorkspaceMove(sessionId);
				},
				children: t("menu.moveToWorkspace")
			});
		}
		function RevealSessionInWorkspaceMenuItem({ sessionId, useMenuOpenState, requestSessionReveal, archived = false, t }) {
			const [, setMenuOpen] = useMenuOpenState();
			if (archived) return null;
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderOpenOutlineRegular, {}),
				onSelect: () => {
					setMenuOpen(false);
					requestSessionReveal(sessionId);
				},
				children: t("menu.revealInWorkspace")
			});
		}
		function DeleteSessionMenuItem({ sessionId, useMenuOpenState, requestSessionDelete, t }) {
			const [, setMenuOpen] = useMenuOpenState();
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 }),
				onSelect: () => {
					setMenuOpen(false);
					requestSessionDelete(sessionId);
				},
				children: t("menu.deleteSession")
			});
		}
		function DeleteSessionForm({ sessionId, deleteSession, onSettle, t }) {
			const [deleting, setDeleting] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const close = () => {
				if (deleting) return;
				onSettle();
			};
			const confirm = () => {
				setDeleting(true);
				setError(null);
				deleteSession(sessionId).then(() => {
					setDeleting(false);
					onSettle();
				}).catch((reason) => {
					setDeleting(false);
					setError(reason instanceof Error ? reason.message : String(reason));
				});
			};
			return (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
				open: true,
				onClose: close,
				closeLabel: t("close"),
				title: t("deleteSession.title"),
				description: t("deleteSession.desc"),
				footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "outline",
					disabled: deleting,
					onClick: close,
					children: t("cancel")
				}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "outline",
					className: WorkspaceBrowser_module_css_default.deleteAction,
					disabled: deleting,
					onClick: confirm,
					children: t("deleteSession.action")
				})] }),
				children: [
					deleting && (0, react_jsx_runtime.jsx)("div", {
						className: WorkspaceBrowser_module_css_default.deleteStatus,
						role: "status",
						children: t("deleteSession.deleting")
					}),
					error !== null && (0, react_jsx_runtime.jsx)("div", {
						className: WorkspaceBrowser_module_css_default.deleteStatus,
						role: "alert",
						children: error
					})
				]
			});
		}
		function SelectionBar({ count, onSelectAll, onDelete, onExit, style, t }) {
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "dft_selectionBar",
				role: "toolbar",
				style,
				"aria-label": t("selection.bar"),
				children: [(0, react_jsx_runtime.jsx)("span", {
					className: "dft_selectionCount",
					children: t("selection.count", { n: count })
				}), (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: "dft_selectionAction",
					onClick: onSelectAll,
					children: t("selection.selectAll")
				}), (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: "dft_selectionAction dft_selectionDelete",
					disabled: count === 0,
					onClick: onDelete,
					children: t("selection.delete")
				}), (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: "dft_selectionAction",
					onClick: onExit,
					children: t("selection.cancel")
				})]
			});
		}
		function DeleteSelectedSessionsForm({ sessionIds, deleteSession, onClose, onDone, t }) {
			const [deleting, setDeleting] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const close = () => {
				if (deleting) return;
				onClose();
			};
			const confirm = async () => {
				setDeleting(true);
				setError(null);
				try {
					for (const sessionId of sessionIds) await deleteSession(sessionId);
					setDeleting(false);
					onDone();
				} catch (reason) {
					setDeleting(false);
					setError(reason instanceof Error ? reason.message : String(reason));
				}
			};
			return (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
				open: true,
				onClose: close,
				closeLabel: t("close"),
				title: t("selection.deleteTitle", { n: sessionIds.length }),
				description: t("selection.deleteDesc"),
				footer: (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "outline",
					disabled: deleting,
					onClick: close,
					children: t("cancel")
				}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					variant: "outline",
					className: WorkspaceBrowser_module_css_default.deleteAction,
					disabled: deleting,
					onClick: confirm,
					children: t("selection.delete")
				})] }),
				children: [
					deleting && (0, react_jsx_runtime.jsx)("div", {
						className: WorkspaceBrowser_module_css_default.deleteStatus,
						role: "status",
						children: t("selection.deleting")
					}),
					error !== null && (0, react_jsx_runtime.jsx)("div", {
						className: WorkspaceBrowser_module_css_default.deleteStatus,
						role: "alert",
						children: error
					})
				]
			});
		}
		function SessionIdMenuItem({ sessionId, useMenuOpenState, copySessionId, t }) {
			const [, setMenuOpen] = useMenuOpenState();
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCopyOutlineRegular, {}),
				onSelect: () => {
					setMenuOpen(false);
					copySessionId(sessionId);
				},
				children: t("menu.sessionId")
			});
		}
		//#endregion
		//#region lib/types/client/locales.js
		/**
		* `workspace` namespace dictionaries: the browsing region (section header,
		* search, tree rows, dialogs) and the pick/add flow. Runtime failure
		* messages (wire error strings) pass through untranslated by policy.
		*/
		/** Simplified Chinese dictionary (the key-set source of truth). */
		const zh = {
			"defaultWorkspace.failed": "无法创建默认工作区，请通过“选择工作区”选择文件夹",
			"draft.workspaceRequired": "请先选择工作区",
			"draft.initializationFailed": "暂时无法填入草稿，请稍后重试",
			"group.ungrouped": "未分组",
			"session.new": "新会话",
			"session.untitled": "未命名",
			"shortcut.noSession": "请先选择一个会话",
			"shortcut.noPicker": "目录选择器不可用",
			"shortcut.directoryBusy": "正在选择或添加工作区",
			"shortcut.noCompletedTurn": "当前会话没有已结束的轮次",
			"shortcut.forkFailed": "无法分叉会话，请重试",
			"section.workspaces": "工作区",
			"section.sessions": "会话",
			"attention.tab": "待处理",
			"attention.aria": "待处理会话：{n}",
			"attention.hint": "仅显示进行中或已完成但未查看的会话",
			"attention.empty": "没有待处理会话",
			"attention.showAll": "查看全部会话",
			"colored.tab": "颜色",
			"colored.aria": "已设置颜色的会话：{n}",
			"colored.hint": "仅显示已设置颜色的会话",
			"colored.empty": "没有已设置颜色的会话",
			"today.tab": "今日",
			"today.aria": "今天的会话：{n}",
			"today.hint": "仅显示今天有更新的会话",
			"today.empty": "今天没有会话",
			"workspaceFilter.all": "全部工作区",
			"workspaceFilter.ungrouped": "未分组",
			"workspaceFilter.label": "按工作区筛选",
			"workspaceFilter.empty": "该工作区没有会话",
			"groupView.label": "会话视图",
			"groupView.list": "列表",
			"groupView.workspace": "按工作区分组",
			"tab.aria": "{name}：{n} 个会话",
			"tab.all": "全部",
			"tab.allAria": "全部会话",
			"tab.empty": "没有符合条件的会话",
			"tabSettings.menu": "Tab 页设置…",
			"tabSettings.title": "Tab 页设置",
			"tabSettings.desc": "添加、移除或修改筛选 Tab；会话需要同时满足该 Tab 的条件。",
			"tabSettings.add": "添加 Tab",
			"tabSettings.remove": "移除",
			"tabSettings.name": "名称",
			"tabSettings.color": "背景色",
			"tabSettings.status": "状态",
			"tabSettings.time": "时间",
			"tabSettings.workspace": "工作区",
			"tabSettings.workspaceCount": "{n} 个工作区",
			"tabSettings.folder": "文件夹",
			"tabSettings.ungrouped": "未分组",
			"tabSettings.noFolder": "无文件夹",
			"tabSettings.newName": "新 Tab",
			"tabSettings.save": "保存",
			"tabSettings.reset": "恢复默认",
			"tabSettings.empty": "还没有 Tab，添加一个开始筛选。",
			"tabSettings.any": "不限",
			"tabSettings.colorYes": "有背景色",
			"tabSettings.colorNo": "无背景色",
			"tabSettings.statusPending": "待处理",
			"tabSettings.statusRunning": "进行中",
			"tabSettings.statusCompleted": "已完成未读",
			"tabSettings.timeToday": "今日",
			"tabSettings.timeYesterday": "昨日",
			"tabSettings.timeLast2": "近 2 日",
			"tabSettings.timeLast3": "近 3 日",
			"tabSettings.timeLast7": "近 7 天",
			"tabSettings.timeCustom": "自定义日期",
			"tabSettings.dateFrom": "开始日期",
			"tabSettings.dateTo": "结束日期",
			"tabSettings.hide": "隐藏",
			"tabSettings.show": "显示",
			"tabSettings.hidden": "已隐藏",
			"tabSettings.error.empty": "请输入名称",
			"tabSettings.error.duplicate": "名称不能重复，请改用其他名称",
			"tabSettings.reorder": "调整顺序：{name}",
			"tabSettings.reorderHint": "拖动调整顺序，或聚焦后按 ↑ / ↓ 移动",
			"tabSettings.moved": "「{name}」已移到第 {n} 位",
			"viewOptions.label": "视图选项",
			"groupBy.label": "分组方式",
			"groupBy.workspace": "按工作区",
			"groupBy.workspaceTree": "按工作区树",
			"groupBy.flat": "单列表",
			"orderBy.label": "排序方式",
			"orderBy.manual": "手动排序",
			"orderBy.updated": "最近更新",
			"filterBy.label": "筛选会话",
			"viewOptions.hideArchived": "隐藏已归档",
			"viewOptions.showArchived": "全部对话（显示已归档）",
			"viewOptions.onlyArchived": "仅显示已归档",
			"folders.expand": "展开其余 {n} 项",
			"sessions.expand": "展开其余 {n} 个会话",
			"sessions.collapse": "收起",
			"empty.none": "暂无会话",
			"empty.noneArchived": "暂无已归档会话",
			"empty.viewOthers": "查看其他会话",
			"empty.noMatches": "无匹配结果",
			"workspace.add": "添加工作区",
			"search.sessions.aria": "搜索会话",
			"search.placeholder": "搜索会话名称",
			"search.questionPlaceholder": "搜索我的提问",
			"search.clear": "清除搜索",
			"search.results.aria": "搜索结果",
			"search.pending": "正在搜索会话历史…",
			"search.noMatches": "无匹配会话",
			"search.noQuestionMatches": "无匹配提问",
			"search.scope.aria": "搜索工作区范围",
			"search.scope.all": "全部工作区",
			"search.mode.aria": "搜索模式",
			"search.mode.sessions": "会话",
			"search.mode.questions": "提问",
			"search.mode.folders": "文件夹",
			"search.folderPlaceholder": "搜索文件夹",
			"search.noFolderMatches": "无匹配文件夹",
			"search.emptyHint": "换个关键词，或切换工作区",
			"search.clearQuery": "清除搜索",
			"search.folderGlobal": "工作区文件夹",
			"search.folderWorkspaces": "{n} 个工作区",
			"search.folderSessions": "{n} 个会话",
			"search.hasMore": "仅显示前 {n} 条结果，请缩小搜索范围。",
			"menu.addWorkspace": "添加工作区…",
			"picker.loading": "正在加载工作区…",
			"conflict.named": "已存在名为“{name}”的工作区。",
			"folderError.title": "无法打开文件夹",
			"folderError.retry": "重新选择",
			"rename": "重命名",
			"rename.workspace.title": "重命名工作区",
			"rename.session.title": "重命名会话",
			"field.workspaceName": "工作区名称",
			"field.sessionName": "会话名称",
			"delete.workspace": "删除工作区",
			"delete.desc": "将把“{name}”从工作区列表中移除。文件夹与会话记录会保留，其会话将显示在“未分组”下。",
			"delete.pending": "正在删除工作区…",
			"menu.fork": "分叉会话",
			"menu.archiveSession": "归档会话",
			"menu.unarchiveSession": "取消归档",
			"menu.pinSession": "置顶会话",
			"menu.unpinSession": "取消置顶",
			"menu.sessionId": "复制 Session ID",
			"menu.deleteSession": "删除会话",
			"deleteSession.title": "删除会话",
			"deleteSession.desc": "删除后无法恢复：会话记录与它的文件都会从磁盘移除。",
			"deleteSession.action": "删除",
			"deleteSession.deleting": "正在删除…",
			"selection.bar": "选择会话",
			"selection.enter": "选择对话",
			"selection.exit": "退出选择",
			"selection.count": "已选 {n} 个",
			"selection.selectAll": "全选",
			"selection.delete": "删除",
			"selection.cancel": "取消",
			"selection.deleteTitle": "删除 {n} 个会话",
			"selection.deleteDesc": "删除后无法恢复：选中会话的记录与文件都会从磁盘移除。",
			"selection.deleting": "正在删除…",
			"menu.revealInWorkspace": "定位到工作区",
			"menu.moveToWorkspace": "移动到工作区…",
			"moveWorkspace.title": "移动到工作区",
			"moveWorkspace.hint": "会把对话文件移到新工作目录，之后的文件操作都以新目录为准。运行中的对话会先保存。",
			"moveWorkspace.empty": "没有其它工作区",
			"toast.sessionIdCopied": "Session ID 已复制",
			"toast.sessionIdCopyFailed": "复制失败，请重试",
			"row.archived": "已归档",
			"row.pinned": "已置顶",
			"toast.archivedNotOpenable": "已归档对话暂时无法查看，请取消归档后查看",
			"toast.archived": "会话已归档，可",
			"toast.stoppedAndArchived": "已停止并归档，可",
			"archive.confirm.title": "停止并归档此会话？",
			"archive.confirm.desc": "“{title}”仍有正在进行的工作。归档会先停止这些工作；之后可在侧栏筛选“全部对话（显示已归档）”中恢复会话，被停止的工作不会自动继续。",
			"archive.confirm.activity": "将被停止的工作",
			"archive.confirm.turn": "进行中的回合",
			"archive.confirm.subagents.one": "{n} 个运行中的子智能体：{names}",
			"archive.confirm.subagents.other": "{n} 个运行中的子智能体：{names}",
			"archive.confirm.jobs.one": "{n} 个后台任务：{names}",
			"archive.confirm.jobs.other": "{n} 个后台任务：{names}",
			"archive.confirm.schedules.one": "{n} 条定时提醒：{names}",
			"archive.confirm.schedules.other": "{n} 条定时提醒：{names}",
			"archive.confirm.other.one": "{n} 项其他工作（{kind}）",
			"archive.confirm.other.other": "{n} 项其他工作（{kind}）",
			"archive.confirm.listSeparator": "、",
			"archive.confirm.action": "停止并归档",
			"archive.confirm.pending": "正在停止并归档…",
			"toast.archivedUndo": "撤销",
			"toast.archivedOr": "或",
			"toast.archivedFilter": "筛选已归档会话",
			"toast.pinFailed": "置顶失败，请稍后重试",
			"toast.unpinFailed": "取消置顶失败，请稍后重试",
			"toast.createFailed": "新建会话失败：{message}",
			"toast.forkRequiresOpen": "请先打开原会话完成迁移，再创建分支",
			"toast.openForkSource": "打开原会话",
			"sessions.count.one": "{n} 个会话",
			"sessions.count.other": "{n} 个会话",
			"actions.workspace.aria": "工作区“{name}”的操作",
			"actions.session.aria": "会话“{name}”的操作",
			"actions.archive": "归档会话",
			"actions.unarchive": "取消归档",
			"actions.pin": "置顶会话",
			"actions.unpin": "取消置顶",
			"actions.newSession": "新会话",
			"actions.newSession.aria": "在“{name}”中新建会话",
			"status.running": "进行中",
			"status.subagentsRunning.one": "{n} 个子智能体运行中",
			"status.subagentsRunning.other": "{n} 个子智能体运行中",
			"status.idle": "空闲",
			"status.waitingApproval": "等待审批",
			"status.planReview": "计划待审",
			"status.waitingAnswer": "等待回答",
			"status.compact.approval": "待审批",
			"status.compact.planReview": "计划待审",
			"status.compact.answer": "待回答",
			"status.completed": "已完成",
			"hover.created": "创建于 {time}",
			"hover.copied": "已复制",
			"date.ymd": "{y}年{m}月{d}日",
			"time.now": "刚刚",
			"time.minutes": "{n}分钟",
			"time.hours": "{n}小时",
			"time.days": "{n}天",
			"time.months": "{n}个月",
			"time.years": "{n}年",
			"folder.new": "新建文件夹",
			"folder.newSessionFolder": "新建会话文件夹",
			"folder.sessionFolder.aria": "会话文件夹“{name}”，{n} 个会话",
			"folder.name.placeholder": "文件夹名称",
			"folder.cancel": "取消",
			"folder.moveToEnd": "移到末尾",
			"folder.rename": "重命名",
			"folder.newChild": "新建子文件夹",
			"folder.delete": "删除文件夹",
			"folder.deleteSession": "删除会话文件夹",
			"folder.color": "颜色",
			"folder.color.none": "无颜色",
			"folder.color.orange": "橙色",
			"folder.color.green": "绿色",
			"folder.color.purple": "紫色",
			"folder.color.red": "红色",
			"folder.color.teal": "青色",
			"folder.color.yellow": "黄色",
			"folder.color.pink": "粉色",
			"folder.color.custom": "自定义颜色",
			"workspace.running": "此工作区有 {n} 个会话在运行",
			"workspace.completed": "此工作区有 {n} 个会话已完成",
			"folder.removeWorkspace": "移出文件夹",
			"folder.delete.title": "删除文件夹？",
			"folder.delete.body": "“{name}”里有 {folders} 个子文件夹、{workspaces} 个工作区；删除后它们移到上一级。",
			"folder.delete.ok": "删除",
			"folder.delete.cancel": "取消",
			"folder.emptyName": "文件夹名称不能为空",
			"folder.duplicate": "已存在同名文件夹",
			"folder.maxDepth": "文件夹最多两层",
			"folder.readOnly": "文件夹由更新版本的 Harness 写入，当前版本只读",
			"folder.new.aria": "新建文件夹",
			"folder.actions.aria": "文件夹“{name}”的操作",
			"folder.row.aria": "文件夹“{name}”，{n} 个工作区",
			"settings.title": "对话导航栏",
			"settings.group": "自动标色",
			"settings.autoColorOnRun.title": "会话开始运行时自动标色",
			"settings.autoColorOnRun.description": "为还没有颜色的会话标上颜色。",
			"settings.autoColor.title": "标色颜色",
			"settings.autoColor.description": "用于自动标色的颜色。",
			"settings.saveFailed": "设置未保存，请重试",
			"time.ago": "{t}前"
		};
		/** English dictionary, checked complete against the zh key set. */
		const en = {
			"defaultWorkspace.failed": "Unable to create default workspace. Use Choose workspace to select a folder.",
			"draft.workspaceRequired": "Choose a workspace first.",
			"draft.initializationFailed": "Could not fill the draft. Please try again shortly.",
			"group.ungrouped": "Ungrouped",
			"session.new": "New Session",
			"session.untitled": "Untitled",
			"shortcut.noSession": "Select a session first",
			"shortcut.noPicker": "Directory picker unavailable",
			"shortcut.directoryBusy": "Selecting or adding a workspace",
			"shortcut.noCompletedTurn": "This session has no completed turn",
			"shortcut.forkFailed": "Could not fork the session. Try again.",
			"section.workspaces": "Workspaces",
			"section.sessions": "Sessions",
			"attention.tab": "Pending",
			"attention.aria": "Sessions needing attention: {n}",
			"attention.hint": "Only show running sessions and completed sessions you haven't opened",
			"attention.empty": "No sessions need attention",
			"attention.showAll": "View all sessions",
			"colored.tab": "Colored",
			"colored.aria": "Sessions with a color: {n}",
			"colored.hint": "Only show sessions with a color",
			"colored.empty": "No colored sessions",
			"today.tab": "Today",
			"today.aria": "Sessions today: {n}",
			"today.hint": "Only show sessions updated today",
			"today.empty": "No sessions today",
			"workspaceFilter.all": "All workspaces",
			"workspaceFilter.ungrouped": "Ungrouped",
			"workspaceFilter.label": "Filter by workspace",
			"workspaceFilter.empty": "No sessions in this workspace",
			"groupView.label": "Session view",
			"groupView.list": "List",
			"groupView.workspace": "Group by workspace",
			"tab.aria": "{name}: {n} sessions",
			"tab.all": "All",
			"tab.allAria": "All sessions",
			"tab.empty": "No matching sessions",
			"tabSettings.menu": "Tab settings…",
			"tabSettings.title": "Tab settings",
			"tabSettings.desc": "Add, remove, or edit filter tabs. A session must match every condition.",
			"tabSettings.add": "Add tab",
			"tabSettings.remove": "Remove",
			"tabSettings.name": "Name",
			"tabSettings.color": "Color",
			"tabSettings.status": "Status",
			"tabSettings.time": "Time",
			"tabSettings.workspace": "Workspace",
			"tabSettings.workspaceCount": "{n} workspaces",
			"tabSettings.folder": "Folder",
			"tabSettings.ungrouped": "Ungrouped",
			"tabSettings.noFolder": "No folder",
			"tabSettings.newName": "New tab",
			"tabSettings.save": "Save",
			"tabSettings.reset": "Reset",
			"tabSettings.empty": "No tabs yet. Add one to start filtering.",
			"tabSettings.any": "Any",
			"tabSettings.colorYes": "Has color",
			"tabSettings.colorNo": "No color",
			"tabSettings.statusPending": "Pending",
			"tabSettings.statusRunning": "Running",
			"tabSettings.statusCompleted": "Completed, unread",
			"tabSettings.timeToday": "Today",
			"tabSettings.timeYesterday": "Yesterday",
			"tabSettings.timeLast2": "Last 2 days",
			"tabSettings.timeLast3": "Last 3 days",
			"tabSettings.timeLast7": "Last 7 days",
			"tabSettings.timeCustom": "Custom dates",
			"tabSettings.dateFrom": "Start date",
			"tabSettings.dateTo": "End date",
			"tabSettings.hide": "Hide",
			"tabSettings.show": "Show",
			"tabSettings.hidden": "Hidden",
			"tabSettings.error.empty": "Enter a name",
			"tabSettings.error.duplicate": "Enter a unique name",
			"tabSettings.reorder": "Reorder {name}",
			"tabSettings.reorderHint": "Drag to reorder, or press ↑ / ↓ when focused",
			"tabSettings.moved": "{name} moved to position {n}",
			"viewOptions.label": "View options",
			"groupBy.label": "Group by",
			"groupBy.workspace": "WorkSpace",
			"groupBy.workspaceTree": "Workspace Tree",
			"groupBy.flat": "In one list",
			"orderBy.label": "Order by",
			"orderBy.manual": "Manual",
			"orderBy.updated": "Last updated",
			"filterBy.label": "Filter sessions",
			"viewOptions.hideArchived": "Hide archived",
			"viewOptions.showArchived": "All conversations (show archived)",
			"viewOptions.onlyArchived": "Archived only",
			"folders.expand": "Show {n} more items",
			"sessions.expand": "Show {n} more sessions",
			"sessions.collapse": "Show less",
			"empty.none": "No sessions yet",
			"empty.noneArchived": "No archived sessions yet",
			"empty.viewOthers": "View other sessions",
			"empty.noMatches": "No matches",
			"workspace.add": "Add workspace",
			"search.sessions.aria": "Search sessions",
			"search.placeholder": "Search session names",
			"search.questionPlaceholder": "Search my questions",
			"search.clear": "Clear search",
			"search.results.aria": "Search results",
			"search.pending": "Searching session history…",
			"search.noMatches": "No matching sessions",
			"search.noQuestionMatches": "No matching questions",
			"search.scope.aria": "Search workspace scope",
			"search.scope.all": "All workspaces",
			"search.mode.aria": "Search mode",
			"search.mode.sessions": "Sessions",
			"search.mode.questions": "Questions",
			"search.mode.folders": "Folders",
			"search.folderPlaceholder": "Search folders",
			"search.noFolderMatches": "No matching folders",
			"search.emptyHint": "Try another keyword or switch workspace",
			"search.clearQuery": "Clear search",
			"search.folderGlobal": "Workspace folder",
			"search.folderWorkspaces": "{n} workspaces",
			"search.folderSessions": "{n} sessions",
			"search.hasMore": "Showing the first {n} results. Narrow your search.",
			"menu.addWorkspace": "Add workspace…",
			"picker.loading": "Loading workspaces…",
			"conflict.named": "A workspace named “{name}” already exists.",
			"folderError.title": "Couldn’t open folder",
			"folderError.retry": "Choose again",
			"rename": "Rename",
			"rename.workspace.title": "Rename workspace",
			"rename.session.title": "Rename session",
			"field.workspaceName": "Workspace name",
			"field.sessionName": "Session name",
			"delete.workspace": "Delete workspace",
			"delete.desc": "This removes “{name}” from the workspace list. The folder and session logs will be kept. Its sessions will appear under Ungrouped.",
			"delete.pending": "Deleting workspace…",
			"menu.fork": "Fork session",
			"menu.archiveSession": "Archive session",
			"menu.unarchiveSession": "Unarchive session",
			"menu.pinSession": "Pin session",
			"menu.unpinSession": "Unpin session",
			"menu.sessionId": "Copy Session ID",
			"menu.deleteSession": "Delete chat",
			"deleteSession.title": "Delete chat",
			"deleteSession.desc": "This cannot be undone: the chat record and its files are removed from disk.",
			"deleteSession.action": "Delete",
			"deleteSession.deleting": "Deleting…",
			"selection.bar": "Select sessions",
			"selection.enter": "Select chats",
			"selection.exit": "Exit selection",
			"selection.count": "{n} selected",
			"selection.selectAll": "Select all",
			"selection.delete": "Delete",
			"selection.cancel": "Cancel",
			"selection.deleteTitle": "Delete {n} chats",
			"selection.deleteDesc": "This cannot be undone: the selected chat records and their files are removed from disk.",
			"selection.deleting": "Deleting…",
			"menu.revealInWorkspace": "Show in workspace",
			"menu.moveToWorkspace": "Move to workspace…",
			"moveWorkspace.title": "Move to workspace",
			"moveWorkspace.hint": "Moves the conversation files to the new working directory. Later file operations use it. Running conversations are flushed first.",
			"moveWorkspace.empty": "No other workspace",
			"toast.sessionIdCopied": "Session ID copied",
			"toast.sessionIdCopyFailed": "Copy failed. Try again.",
			"row.archived": "Archived",
			"row.pinned": "Pinned",
			"toast.archivedNotOpenable": "Archived sessions cannot be opened. Unarchive it to view.",
			"toast.archived": "Session archived. You can ",
			"toast.stoppedAndArchived": "Session stopped and archived. You can ",
			"archive.confirm.title": "Stop and archive this session?",
			"archive.confirm.desc": "“{title}” still has work in progress. Archiving stops it first; you can restore the session later from the “All conversations (show archived)” filter in the sidebar, and the stopped work will not resume on its own.",
			"archive.confirm.activity": "Work that will be stopped",
			"archive.confirm.turn": "The turn in progress",
			"archive.confirm.subagents.one": "{n} running subagent: {names}",
			"archive.confirm.subagents.other": "{n} running subagents: {names}",
			"archive.confirm.jobs.one": "{n} background job: {names}",
			"archive.confirm.jobs.other": "{n} background jobs: {names}",
			"archive.confirm.schedules.one": "{n} scheduled reminder: {names}",
			"archive.confirm.schedules.other": "{n} scheduled reminders: {names}",
			"archive.confirm.other.one": "{n} other item of work ({kind})",
			"archive.confirm.other.other": "{n} other items of work ({kind})",
			"archive.confirm.listSeparator": ", ",
			"archive.confirm.action": "Stop and archive",
			"archive.confirm.pending": "Stopping and archiving…",
			"toast.archivedUndo": "undo",
			"toast.archivedOr": " or ",
			"toast.archivedFilter": "filter archived sessions",
			"toast.pinFailed": "Pin failed. Try again later.",
			"toast.unpinFailed": "Unpin failed. Try again later.",
			"toast.createFailed": "New session failed: {message}",
			"toast.forkRequiresOpen": "Open the original session to complete migration before creating a branch.",
			"toast.openForkSource": "Open original session",
			"sessions.count.one": "{n} session",
			"sessions.count.other": "{n} sessions",
			"actions.workspace.aria": "Workspace actions for {name}",
			"actions.session.aria": "Session actions for {name}",
			"actions.archive": "Archive",
			"actions.unarchive": "Unarchive",
			"actions.pin": "Pin",
			"actions.unpin": "Unpin",
			"actions.newSession": "New session",
			"actions.newSession.aria": "New session in {name}",
			"status.running": "Running",
			"status.subagentsRunning.one": "{n} subagent running",
			"status.subagentsRunning.other": "{n} subagents running",
			"status.idle": "Idle",
			"status.waitingApproval": "Waiting for approval",
			"status.planReview": "Plan awaiting review",
			"status.waitingAnswer": "Waiting for answer",
			"status.compact.approval": "Approval",
			"status.compact.planReview": "Plan review",
			"status.compact.answer": "Answer",
			"status.completed": "Completed",
			"hover.created": "Created {time}",
			"hover.copied": "Copied",
			"date.ymd": "{y}-{m}-{d}",
			"time.now": "now",
			"time.minutes": "{n}min",
			"time.hours": "{n}h",
			"time.days": "{n}d",
			"time.months": "{n}mo",
			"time.years": "{n}y",
			"folder.new": "New folder",
			"folder.newSessionFolder": "New session folder",
			"folder.sessionFolder.aria": "Session folder “{name}”, {n} sessions",
			"folder.name.placeholder": "Folder name",
			"folder.cancel": "Cancel",
			"folder.moveToEnd": "Move to end",
			"folder.rename": "Rename",
			"folder.newChild": "New subfolder",
			"folder.delete": "Delete folder",
			"folder.deleteSession": "Delete session folder",
			"folder.color": "Color",
			"folder.color.none": "No color",
			"folder.color.orange": "Orange",
			"folder.color.green": "Green",
			"folder.color.purple": "Purple",
			"folder.color.red": "Red",
			"folder.color.teal": "Teal",
			"folder.color.yellow": "Yellow",
			"folder.color.pink": "Pink",
			"folder.color.custom": "Custom color",
			"workspace.running": "{n} session(s) running in this workspace",
			"workspace.completed": "{n} finished session(s) to review",
			"folder.removeWorkspace": "Remove from folder",
			"folder.delete.title": "Delete folder?",
			"folder.delete.body": "“{name}” holds {folders} subfolders and {workspaces} workspaces. They move up one level after deletion.",
			"folder.delete.ok": "Delete",
			"folder.delete.cancel": "Cancel",
			"folder.emptyName": "Folder name cannot be empty",
			"folder.duplicate": "A folder with this name already exists",
			"folder.maxDepth": "Folders nest two levels deep",
			"folder.readOnly": "This document was written by a newer Harness version; folders are read-only here",
			"folder.new.aria": "New folder",
			"folder.actions.aria": "Folder “{name}” actions",
			"folder.row.aria": "Folder “{name}”, {n} workspaces",
			"settings.title": "Session Navigator",
			"settings.group": "Automatic coloring",
			"settings.autoColorOnRun.title": "Color sessions when a run starts",
			"settings.autoColorOnRun.description": "Colors sessions without a color when a run starts.",
			"settings.autoColor.title": "Color",
			"settings.autoColor.description": "The color used for automatic coloring.",
			"settings.saveFailed": "Could not save the setting. Try again.",
			"time.ago": "{t} ago"
		};
		//#endregion
		//#region lib/types/client/index.js
		/** Dictionary namespace owned by this plugin. */
		const NS = "folderTree";
		/**
		* Required services (cordis fiber inject). The target slots are declared by
		* the ui-sidebar / ui-conversation applies, whose activation order relative
		* to this one is NOT constrained: dsh.client.inject edges are informational
		* (loading/prefetch metadata, never apply sequencing) and neither owner
		* provides a waitable service. apply therefore depends on each slot
		* declaration through `slots.inject()` instead of assuming order.
		*/
		const inject = [
			"slots",
			"sessions",
			"workspaces",
			"locale",
			"remote",
			"remote.directoryPicker",
			"layout",
			"shortcuts",
			"remoteAccess"
		];
		/**
		* Register the browser and picker once their slot declarations are on the
		* ledger. Inject factories return plain callbacks; data reads use the
		* framework's global hooks.
		* @param ctx - client root context.
		*/

		/**
		* The directory-flow occupant this plugin owns: a renderless bridge that runs one
		* native pick per rising `open` edge and reports exactly one outcome. It replaces the
		* shipped picker entries, whose hole belongs to the shadowed ui-workspace entry.
		* @param props - Owner conversation plus the injected pick call.
		* @returns nothing — the native chooser renders on the host display.
		*/
		function NativeDirectoryFlow({ open, pick, onPicked, onCancel, onError }) {
			const armed = (0, react.useRef)(false);
			const outcome = (0, react.useRef)({ onPicked, onCancel, onError });
			outcome.current = { onPicked, onCancel, onError };
			(0, react.useEffect)(() => {
				if (!open) {
					armed.current = false;
					return;
				}
				if (armed.current) return;
				armed.current = true;
				pick().then((path) => {
					if (path === null || path === void 0) outcome.current.onCancel();
					else outcome.current.onPicked(path);
				}, (reason) => {
					outcome.current.onError(reason instanceof Error ? reason.message : String(reason));
				});
			}, [open, pick]);
			return null;
		}

		//#region dsh-folder-tree/folder-tree (local additions)
		const FOLDER_API = "/dsh-folder-tree/api";
		class FolderRequestError extends Error {
			constructor(message, code, status) {
				super(message);
				this.name = "FolderRequestError";
				this.code = code;
				this.status = status;
			}
		}
		/**
		* The folder document, mirrored from the Host endpoint.
		* Snapshots are replaced (never mutated) so `useFolderSnapshot` can compare
		* identity; every mutation answers with the whole document, which keeps two
		* tabs from overwriting each other with stale snapshots.
		* @returns snapshot access, subscription, and one operation at a time.
		*/
		function createFolderTreeSource() {
			let snapshot = {
				phase: "loading",
				state: null,
				readOnly: false,
				error: null
			};
			const listeners = new Set();
			let started = null;
			// Dialog state lives next to the data snapshot: the session menu lives in a
			// slot of its own, so it can only ask the browser to open a dialog.
			let pendingWorkspaceMove = null;
			let pendingSessionDelete = null;
			let pendingSessionReveal = null;
			const notify = () => {
				for (const listener of [...listeners]) {
					try {
						listener();
					} catch (error) {
						console.warn("folder tree listener failed:", error);
					}
				}
			};
			const publish = (next) => {
				snapshot = next;
				notify();
			};
			const request = async (path, init) => {
				const response = await fetch(`${FOLDER_API}${path}`, {
					credentials: "same-origin",
					cache: "no-store",
					...init
				});
				let payload = null;
				try {
					payload = await response.json();
				} catch {
					payload = null;
				}
				return {
					response,
					payload
				};
			};
			const adopt = (payload, readOnly) => {
				publish({
					phase: "ready",
					state: payload?.state ?? null,
					readOnly,
					error: null
				});
			};
			const load = async () => {
				try {
					const { response, payload } = await request("/state");
					if (!response.ok || payload?.ok !== true) throw new FolderRequestError(payload?.error ?? `HTTP ${response.status}`, payload?.code ?? "http-error", response.status);
					adopt(payload, payload.readOnly === true);
				} catch (error) {
					publish({
						phase: snapshot.state === null ? "error" : "ready",
						state: snapshot.state,
						readOnly: snapshot.readOnly,
						error
					});
				}
			};
			return {
				getSnapshot: () => ({
					...snapshot,
					pendingWorkspaceMove,
					pendingSessionDelete,
					pendingSessionReveal
				}),
				requestWorkspaceMove: (sessionId) => {
					pendingWorkspaceMove = sessionId;
					notify();
				},
				settleWorkspaceMove: () => {
					pendingWorkspaceMove = null;
					notify();
				},
				requestSessionDelete: (sessionId) => {
					pendingSessionDelete = sessionId;
					notify();
				},
				settleSessionDelete: () => {
					pendingSessionDelete = null;
					notify();
				},
				requestSessionReveal: (sessionId) => {
					pendingSessionReveal = sessionId;
					notify();
				},
				settleSessionReveal: () => {
					pendingSessionReveal = null;
					notify();
				},
				/**
				* Delete one stored conversation: the Host stops its writer, drops it from
				* every index and removes the artifact. Rejects with `FolderRequestError`
				* carrying the Host code (`no-artifact`, `unsupported`).
				*/
				async deleteSession(sessionId) {
					let result;
					try {
						result = await request("/delete", {
							method: "POST",
							headers: { "content-type": "application/json" },
							body: JSON.stringify({ sessionId })
						});
					} catch (error) {
						throw new FolderRequestError(error instanceof Error ? error.message : String(error), "network", 0);
					}
					const { response, payload } = result;
					if (response.ok && payload?.ok === true) {
						adopt(payload, false);
						return payload;
					}
					if (payload?.state !== void 0) adopt(payload, payload.readOnly === true);
					throw new FolderRequestError(payload?.error ?? `HTTP ${response.status}`, payload?.code ?? "http-error", response.status);
				},
				subscribe: (listener) => {
					listeners.add(listener);
					if (started === null) started = load();
					return () => {
						listeners.delete(listener);
					};
				},
				refresh: () => load(),
				/**
				* Move one conversation into another workspace for real: the Host rewrites
				* the stored session's working directory and republishes its artifact.
				* Rejects with `FolderRequestError` carrying the Host code
				* (`target-exists`, `no-artifact`, `subagent`, …).
				*/
				async moveToWorkspace(sessionId, workspaceId) {
					let result;
					try {
						result = await request("/move", {
							method: "POST",
							headers: { "content-type": "application/json" },
							body: JSON.stringify({ sessionId, workspaceId })
						});
					} catch (error) {
						throw new FolderRequestError(error instanceof Error ? error.message : String(error), "network", 0);
					}
					const { response, payload } = result;
					if (response.ok && payload?.ok === true) {
						adopt(payload, false);
						return payload;
					}
					if (payload?.state !== void 0) adopt(payload, payload.readOnly === true);
					throw new FolderRequestError(payload?.error ?? `HTTP ${response.status}`, payload?.code ?? "http-error", response.status);
				},
				/**
				* Search sessions or the user's typed questions. The Host owns both
				* modes: the shipped search cannot match Chinese substrings and cannot
				* tell a typed prompt from a system-injected one.
				* Rejects with `FolderRequestError` carrying the Host code.
				*/
				async search(input, signal) {
					let result;
					try {
						result = await request("/search", {
							method: "POST",
							headers: { "content-type": "application/json" },
							body: JSON.stringify(input),
							signal
						});
					} catch (error) {
						throw new FolderRequestError(error instanceof Error ? error.message : String(error), "network", 0);
					}
					const { response, payload } = result;
					if (response.ok && payload?.ok === true) return payload;
					throw new FolderRequestError(payload?.error ?? `HTTP ${response.status}`, payload?.code ?? "http-error", response.status);
				},
				/**
				* Run one folder operation. Rejects with `FolderRequestError`, whose
				* `code` is the Host error code (`duplicate-name`, `depth-limit`, …).
				*/
				async run(operation) {
					let result;
					try {
						result = await request("/op", {
							method: "POST",
							headers: { "content-type": "application/json" },
							body: JSON.stringify(operation)
						});
					} catch (error) {
						throw new FolderRequestError(error instanceof Error ? error.message : String(error), "network", 0);
					}
					const { response, payload } = result;
					if (response.ok && payload?.ok === true) {
						adopt(payload, false);
						return payload;
					}
					if (payload?.state !== void 0) adopt(payload, payload.readOnly === true);
					throw new FolderRequestError(payload?.error ?? `HTTP ${response.status}`, payload?.code ?? "http-error", response.status);
				}
			};
		}
		/** Subscribe a component to a folder source snapshot. */
		function useFolderSnapshot(source) {
			const [snapshot, setSnapshot] = (0, react.useState)(() => source.getSnapshot());
			(0, react.useEffect)(() => {
				setSnapshot(source.getSnapshot());
				return source.subscribe(() => {
					setSnapshot(source.getSnapshot());
				});
			}, [source]);
			return snapshot;
		}
		/** Folders under one parent, in their stored order. */
		function folderChildren(state, parentId) {
			const folders = state?.folders ?? [];
			return folders.filter((folder) => (folder.parentId ?? null) === parentId).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
		}
		/** Session folders of one workspace, in their stored order. */
		function sessionFoldersOf(state, workspaceId) {
			return (state?.sessionFolders ?? []).filter((folder) => folder.workspaceId === workspaceId).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
		}
		/**
		* Move conversations between workspaces for display only. The platform files a
		* session under the workspace whose path matches its working directory and has
		* no command to change that directory, so the sidebar applies its own override
		* instead: the row is rendered under the chosen workspace, the session itself
		* keeps its original working directory.
		*/
		function applySessionWorkspaceOverrides(workspaces, folderState) {
			const override = folderState?.placement?.sessionWorkspace;
			if (override === void 0 || Object.keys(override).length === 0) return workspaces;
			const members = new Map(workspaces.map((workspace) => [workspace.workspaceId, new Set(workspace.sessionIds)]));
			const arrivals = new Map();
			for (const [sessionId, workspaceId] of Object.entries(override)) {
				for (const set of members.values()) set.delete(sessionId);
				members.get(workspaceId)?.add(sessionId);
				arrivals.set(workspaceId, [...(arrivals.get(workspaceId) ?? []), sessionId]);
			}
			return workspaces.map((workspace) => {
				// Moved rows land on top: they are usually the rows the user just acted on, and
				// appending would hide them behind the workspace's fold.
				const incoming = arrivals.get(workspace.workspaceId) ?? [];
				const rest = [...(members.get(workspace.workspaceId) ?? workspace.sessionIds)].filter((id) => !incoming.includes(id));
				return {
					...workspace,
					sessionIds: [...incoming, ...rest]
				};
			});
		}
		/** Workspaces placed anywhere inside `folderId` (the folder itself plus its children). */
		function folderWorkspaceCount(state, folderId) {
			const folders = state?.folders ?? [];
			const ids = new Set([folderId]);
			for (let changed = true; changed;) {
				changed = false;
				for (const folder of folders) if (folder.parentId !== null && folder.parentId !== void 0 && ids.has(folder.parentId) && !ids.has(folder.id)) {
					ids.add(folder.id);
					changed = true;
				}
			}
			const placement = state?.placement?.workspaces ?? {};
			let count = 0;
			for (const folder of ids) for (const value of Object.values(placement)) if (value === folder) count += 1;
			return count;
		}
		/** Sessions placed anywhere inside one session folder (the folder itself plus its children). */
		function sessionFolderSessionCount(state, folderId) {
			const folders = state?.sessionFolders ?? [];
			const ids = new Set([folderId]);
			for (let changed = true; changed;) {
				changed = false;
				for (const folder of folders) if (folder.parentId !== null && folder.parentId !== void 0 && ids.has(folder.parentId) && !ids.has(folder.id)) {
					ids.add(folder.id);
					changed = true;
				}
			}
			const placement = state?.placement?.sessions ?? {};
			let count = 0;
			for (const value of Object.values(placement)) if (ids.has(value)) count += 1;
			return count;
		}
		/** Placeholder shown by an inline editor (no focus stealing while typing). */
		const FOLDER_NAME_MAX = 40;
		/** The palette green a session picks up by itself as soon as it starts running. */
		const AUTO_SESSION_GREEN = "#3f9f6e";
		/**
		* Presets offered next to the color control. Blue is deliberately absent:
		* it already means "the workspace you are in" on the folder glyph.
		*/
		const FOLDER_PALETTE = [
			{
				hex: "#e08a2e",
				key: "orange"
			},
			{
				hex: "#3f9f6e",
				key: "green"
			},
			{
				hex: "#8a63d2",
				key: "purple"
			},
			{
				hex: "#da5a52",
				key: "red"
			},
			{
				hex: "#2f9ba8",
				key: "teal"
			},
			{
				hex: "#d9a227",
				key: "yellow"
			},
			{
				hex: "#d2649d",
				key: "pink"
			}
		];
		/** Trailing debounce for the color control: a drag must not write per pixel. */
		const COLOR_COMMIT_DELAY = 220;
		const SWATCH_SIZE = 24;
		const SWATCH_GAP = 2;
		const PICKER_PADDING = 8;
		const PICKER_WIDTH = (FOLDER_PALETTE.length + 2) * SWATCH_SIZE + (FOLDER_PALETTE.length + 1) * SWATCH_GAP + PICKER_PADDING * 2;
		const PICKER_HEIGHT = SWATCH_SIZE + 12;
		/**
		* Swatch strip for one folder's color. Rendered inside the row but with
		* `position: fixed`, so the sidebar's scroll container cannot clip it and
		* nothing above the row has to know it exists.
		*/
		function FolderColorPicker({ anchor, value, onPick, onClose, t }) {
			const ref = (0, react.useRef)(null);
			const timer = (0, react.useRef)(null);
			const pending = (0, react.useRef)(null);
			const [draft, setDraft] = (0, react.useState)(value);
			const flush = (0, react.useCallback)(() => {
				if (timer.current !== null) {
					clearTimeout(timer.current);
					timer.current = null;
				}
				if (pending.current === null) return;
				const next = pending.current;
				pending.current = null;
				onPick(next, false);
			}, [onPick]);
			(0, react.useEffect)(() => {
				const onPointerDown = (event) => {
					if (ref.current !== null && ref.current.contains(event.target)) return;
					flush();
					onClose();
				};
				const onKeyDown = (event) => {
					if (event.key !== "Escape") return;
					event.stopPropagation();
					flush();
					onClose();
				};
				document.addEventListener("pointerdown", onPointerDown, true);
				document.addEventListener("keydown", onKeyDown, true);
				return () => {
					document.removeEventListener("pointerdown", onPointerDown, true);
					document.removeEventListener("keydown", onKeyDown, true);
					flush();
				};
			}, [onClose, flush]);
			const left = Math.max(8, Math.min(window.innerWidth - PICKER_WIDTH - 8, anchor.right - PICKER_WIDTH));
			const below = anchor.bottom + 4;
			const top = below + PICKER_HEIGHT > window.innerHeight - 8 ? Math.max(8, anchor.top - PICKER_HEIGHT - 4) : below;
			const swatch = ({ hex, key }) => (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: clsx("dft_colorSwatch", value === hex && "dft_colorSwatchSelected"),
				"aria-label": t(`folder.color.${key}`),
				"aria-pressed": value === hex,
				"data-dft-color": hex,
				style: { "--dft-dot": hex },
				onClick: (event) => {
					event.stopPropagation();
					onPick(hex, true);
				},
				children: (0, react_jsx_runtime.jsx)("span", { className: "dft_colorSwatchDot" })
			}, hex);
			const none = (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: clsx("dft_colorSwatch", value === null && "dft_colorSwatchSelected"),
				"aria-label": t("folder.color.none"),
				"aria-pressed": value === null,
				"data-dft-color": "none",
				onClick: (event) => {
					event.stopPropagation();
					onPick(null, true);
				},
				children: (0, react_jsx_runtime.jsx)("span", { className: "dft_colorSwatchNone" })
			}, "none");
			const onCustom = (hex) => {
				setDraft(hex);
				pending.current = hex;
				if (timer.current !== null) clearTimeout(timer.current);
				timer.current = setTimeout(flush, COLOR_COMMIT_DELAY);
			};
			const custom = (0, react_jsx_runtime.jsxs)("label", {
				className: "dft_colorSwatch dft_colorSwatchCustom",
				title: t("folder.color.custom"),
				style: { "--dft-dot": draft ?? "#8a63d2" },
				onClick: (event) => {
					event.stopPropagation();
				},
				children: [(0, react_jsx_runtime.jsx)("span", { className: "dft_colorSwatchRing" }), (0, react_jsx_runtime.jsx)("input", {
					type: "color",
					className: "dft_colorInput",
					"aria-label": t("folder.color.custom"),
					value: draft ?? "#8a63d2",
					onChange: (event) => {
						onCustom(event.target.value);
					}
				})]
			}, "custom");
			return (0, react_jsx_runtime.jsxs)("div", {
				ref,
				className: "dft_colorPicker",
				role: "group",
				"aria-label": t("folder.color"),
				style: {
					left: `${String(left)}px`,
					top: `${String(top)}px`
				},
				onClick: (event) => {
					event.stopPropagation();
				},
				children: [none, ...FOLDER_PALETTE.map(swatch), custom]
			});
		}
		/**
		* Session-row colour panel: a menu item cannot host a popover, so the
		* session menu opens this overlay instead and the panel paints itself
		* fixed under the row it belongs to.
		*/
		const sessionColorApi = {
			get: () => null,
			run: () => void 0
		};
		/** Open the session colour panel under the row that asked for it. */
		function requestSessionColor(sessionId) {
			const row = document.querySelector(`[data-row-key="session:${sessionId}"]`);
			if (row === null) return;
			const rect = row.getBoundingClientRect();
			sessionColorPanel.open({
				sessionId,
				anchor: {
					top: rect.top,
					bottom: rect.bottom,
					right: rect.right
				},
				value: sessionColorApi.get(sessionId),
				run: (color) => {
					sessionColorApi.run(sessionId, color);
				}
			});
		}
		const sessionColorPanel = {
			value: null,
			listeners: /* @__PURE__ */ new Set(),
			emit() {
				for (const listener of this.listeners) listener();
			},
			subscribe(listener) {
				this.listeners.add(listener);
				return () => {
					this.listeners.delete(listener);
				};
			},
			read() {
				return this.value;
			},
			open(next) {
				this.value = next;
				this.emit();
			},
			close() {
				if (this.value === null) return;
				this.value = null;
				this.emit();
			}
		};
		/** The overlay itself, mounted in `shell.overlay`. */
		function SessionColorOverlay({ t }) {
			const panel = (0, react.useSyncExternalStore)(sessionColorPanel.subscribe.bind(sessionColorPanel), sessionColorPanel.read.bind(sessionColorPanel));
			if (panel === null) return null;
			return (0, react_jsx_runtime.jsx)(FolderColorPicker, {
				anchor: panel.anchor,
				value: panel.value ?? null,
				onPick: (color, close) => {
					panel.run(color);
					if (close) sessionColorPanel.close();
				},
				onClose: () => {
					sessionColorPanel.close();
				},
				t
			});
		}
		/**
		* One row of the folder tree. Mirrors the workspace row's anatomy
		* (chevron, title, hover actions) so a folder reads as a sibling
		* container rather than as a second kind of row.
		*/
		/**
		* Pick the workspace a conversation is displayed under. This never changes the
		* session's working directory: the sidebar only re-files the row.
		*/
		function MoveSessionWorkspaceDialog({ sessionId, workspaces, onClose, onPick, t }) {
			const [busy, setBusy] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const choose = (workspaceId) => {
				if (busy) return;
				setBusy(true);
				setError(null);
				onPick(workspaceId).catch((reason) => {
					setBusy(false);
					setError(folderErrorMessage(reason, t));
				});
			};
			return (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
				open: true,
				onClose: busy ? () => {} : onClose,
				closeLabel: t("close"),
				title: t("moveWorkspace.title"),
				children: (0, react_jsx_runtime.jsxs)("div", {
					className: "dft_moveSection",
					children: [
						(0, react_jsx_runtime.jsx)("p", {
							className: "dft_moveHint",
							children: t("moveWorkspace.hint")
						}),
						workspaces.length === 0 ? (0, react_jsx_runtime.jsx)("p", {
							className: "dft_moveHint",
							children: t("moveWorkspace.empty")
						}) : (0, react_jsx_runtime.jsx)("div", {
							className: "dft_moveList",
							children: workspaces.map((workspace) => (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "dft_moveRow",
								disabled: busy,
								"data-dft-move-workspace": workspace.workspaceId,
								onClick: () => choose(workspace.workspaceId),
								children: workspace.title
							}, workspace.workspaceId))
						}),
						error !== null && (0, react_jsx_runtime.jsx)("p", {
							className: "dft_nameError",
							children: error
						}),
						(0, react_jsx_runtime.jsx)("input", {
							type: "hidden",
							value: sessionId,
							readOnly: true
						})
					]
				})
			});
		}
		function FolderRowItem({ folder, depth, expanded, revealed = false, count, running = 0, completed = 0, onToggle, onRename, onNewChild, onDelete, onColor, onMoveToEnd, onNewSession, canNest, allowChild = true, kind = "workspace", drop, drag, t }) {
			const [menuOpen, setMenuOpen] = (0, react.useState)(false);
			const [colorOpen, setColorOpen] = (0, react.useState)(false);
			const [colorAnchor, setColorAnchor] = (0, react.useState)(null);
			const rowRef = (0, react.useRef)(null);
			const openColorPicker = () => {
				const rect = rowRef.current?.getBoundingClientRect();
				setColorAnchor(rect ?? null);
				setColorOpen(rect !== undefined && rect !== null);
			};
			const rowKey = `${kind === "session" ? "sessionFolder" : "folder"}:${folder.id}`;
			const label = kind === "session" ? t("folder.sessionFolder.aria", {
				name: folder.name,
				n: count
			}) : t("folder.row.aria", {
				name: folder.name,
				n: count
			});
			const colorItem = {
				id: "color",
				label: t("folder.color"),
				icon: (0, react_jsx_runtime.jsx)("span", {
					className: folder.color === undefined || folder.color === null ? "dft_colorSwatchNone" : "dft_colorSwatchDot",
					style: folder.color === undefined || folder.color === null ? void 0 : { "--dft-dot": folder.color }
				})
			};
			const items = [{
				id: "rename",
				label: t("folder.rename"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconEditOutlineRegular, {})
			}, ...(allowChild ? [{
				id: "newChild",
				label: t("folder.newChild"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconPlusOutlineRegular, {}),
				disabled: !canNest
			}] : []), colorItem, ...(onMoveToEnd === void 0 ? [] : [{
				id: "moveToEnd",
				label: t("folder.moveToEnd"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, {})
			}]), {
				id: "delete",
				label: kind === "session" ? t("folder.deleteSession") : t("folder.delete"),
				icon: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconTrashOutlineRegular, {}),
				danger: true
			}];
			const insideRunning = running;
			const insideCompleted = completed;
			return (0, react_jsx_runtime.jsxs)("div", {
				className: clsx(Rows_module_css_default.projectRow, "dft_folderRow", folder.color !== undefined && folder.color !== null && "dft_coloredRow", colorOpen && "dft_rowLifted", menuOpen && Rows_module_css_default.menuOpen, drop?.active && "dft_folderDropActive", drop?.invalid && "dft_folderDropInvalid", drag?.active === true && "dft_folderDragging", revealed && "dft_folderRevealed"),
				ref: rowRef,
				style: folder.color === undefined || folder.color === null ? void 0 : { "--dft-row": folder.color },
				"data-row-key": rowKey,
				"data-dft-folder": folder.id,
				"data-dft-folder-kind": kind,
				role: "treeitem",
				"aria-expanded": expanded,
				"aria-level": depth + 1,
				"aria-label": label,
				draggable: drag !== void 0,
				onClick: onToggle,
				onDragStart: drag === void 0 ? void 0 : (e) => {
					e.dataTransfer.effectAllowed = "move";
					e.dataTransfer.setData("application/x-dsh-folder", rowKey);
					drag.start();
				},
				onDragEnd: drag?.end,
				onDragOver: drop?.onDragOver,
				onDragLeave: drop?.onDragLeave,
				onDrop: drop?.onDrop,
				children: [(0, react_jsx_runtime.jsx)("span", {
					className: clsx(Rows_module_css_default.slot, Rows_module_css_default.chevron, "dft_folderChevron", !insideRunning && insideCompleted > 0 && "dft_doneBadge"),
					"aria-label": running > 0 ? t("workspace.running", { n: running }) : insideCompleted > 0 ? t("workspace.completed", { n: insideCompleted }) : void 0,
					title: running > 0 ? t("workspace.running", { n: running }) : insideCompleted > 0 ? t("workspace.completed", { n: insideCompleted }) : void 0,
					"data-dft-busy": running > 0 ? "" : void 0,
					"data-dft-done": running === 0 && insideCompleted > 0 ? "" : void 0,
					children: running > 0 ? (0, react_jsx_runtime.jsx)(BusySpinner, {}) : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconTriangleRightFillRegular, { className: clsx(Rows_module_css_default.arrow, expanded && Rows_module_css_default.arrowOpen) })
				}), (0, react_jsx_runtime.jsxs)("span", {
					className: clsx(Rows_module_css_default.projectText, "dft_folderTitleRow"),
					children: [(0, react_jsx_runtime.jsx)("span", {
						className: clsx(Rows_module_css_default.title, "dft_folderTitle"),
						children: folder.name
					})]
				}), (0, react_jsx_runtime.jsx)("span", {
					className: Rows_module_css_default.rowActions,
					children: [onNewSession === void 0 ? null : (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
						label: t("actions.newSession"),
						side: "bottom",
						align: "end",
						delayMs: 500,
						portal: true,
						children: (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: Rows_module_css_default.iconButton,
							"aria-label": t("actions.newSession.aria", { name: folder.name }),
							onClick: (e) => {
								e.stopPropagation();
								onNewSession?.();
							},
							children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconNewChatOutlineRegular, {})
						})
					}), (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
						open: menuOpen,
						onClose: () => {
							setMenuOpen(false);
						},
						items,
						onSelect: (id) => {
							setMenuOpen(false);
							if (id === "rename") onRename();
							else if (id === "newChild") onNewChild();
							else if (id === "color") openColorPicker();
							else if (id === "moveToEnd") onMoveToEnd?.();
							else if (id === "delete") onDelete();
						},
						portal: true,
						closeOnPointerLeave: true,
						anchor: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tooltip, {
							label: t("folder.actions.aria", { name: folder.name }),
							side: "bottom",
							delayMs: 500,
							portal: true,
							children: (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: Rows_module_css_default.iconButton,
								"aria-label": t("folder.actions.aria", { name: folder.name }),
								onClick: (e) => {
									e.stopPropagation();
									setMenuOpen((value) => !value);
								},
								children: (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconEllipsisOutlineRegular, {})
							})
						})
					})]
				}), colorOpen && colorAnchor !== null ? (0, react_jsx_runtime.jsx)(FolderColorPicker, {
					anchor: colorAnchor,
					value: folder.color ?? null,
					onPick: (color, close) => {
						if (close === true) setColorOpen(false);
						onColor(color);
					},
					onClose: () => {
						setColorOpen(false);
					},
					t
				}) : null]
			});
		}
		/**
		* Inline name editor used for create and rename. Enter commits, Escape
		* cancels, blur commits — the row never grows tall enough to shift the tree.
		*/
		function FolderNameEditor({ value, placeholder, onChange, onCommit, onCancel, onBlur }) {
			return (0, react_jsx_runtime.jsx)("input", {
				autoFocus: true,
				className: "dft_nameInput",
				type: "text",
				placeholder,
				maxLength: FOLDER_NAME_MAX,
				value,
				"aria-label": placeholder,
				onChange: (e) => {
					onChange(e.target.value);
				},
				onClick: (e) => {
					e.stopPropagation();
				},
				onBlur: () => {
					if (onBlur) onBlur();
					else onCommit();
				},
				onKeyDown: (e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						e.stopPropagation();
						onCommit();
					} else if (e.key === "Escape") {
						e.preventDefault();
						e.stopPropagation();
						onCancel();
					}
				}
			});
		}
		/** Map the Host error code onto the sentence the row shows. */
		function folderErrorMessage(error, t) {
			switch (error?.code) {
				case "duplicate-name": return t("folder.duplicate");
				case "depth-limit": return t("folder.maxDepth");
				case "empty-name":
				case "invalid-name": return t("folder.emptyName");
				case "read-only": return t("folder.readOnly");
				default: return error instanceof Error ? error.message : String(error);
			}
		}
		/**
		* Settings → 对话导航栏: the run-start auto-colour switch and the colour it uses.
		* Both write the shared folder document, so the sidebar and every window
		* see the same choice. The colour control reuses the sidebar palette.
		*/
		function FolderTreeSettingsSection({ folderTree, t }) {
			const snapshot = useFolderSnapshot(folderTree);
			const preferences = snapshot.state?.preferences ?? {
				autoColorOnRun: true,
				autoColor: AUTO_SESSION_GREEN
			};
			const readOnly = snapshot.readOnly === true;
			const [busy, setBusy] = (0, react.useState)(false);
			const [failed, setFailed] = (0, react.useState)(false);
			const colorTimer = (0, react.useRef)(null);
			const pendingColor = (0, react.useRef)(null);
			const reportFailure = (0, react.useCallback)((error) => {
				console.warn("[dsh-folder-tree] save preference failed", error);
				setFailed(true);
			}, []);
			const store = (0, react.useCallback)((patch) => {
				setFailed(false);
				return folderTree.run({
					op: "setPreferences",
					preferences: patch
				}).catch(reportFailure);
			}, [folderTree, reportFailure]);
			const flushColor = (0, react.useCallback)(() => {
				if (colorTimer.current !== null) {
					clearTimeout(colorTimer.current);
					colorTimer.current = null;
				}
				const next = pendingColor.current;
				if (next === null) return;
				pendingColor.current = null;
				store({ autoColor: next });
			}, [store]);
			(0, react.useEffect)(() => () => flushColor(), [flushColor]);
			const pickColor = (hex) => {
				if (colorTimer.current !== null) {
					clearTimeout(colorTimer.current);
					colorTimer.current = null;
				}
				pendingColor.current = null;
				store({ autoColor: hex });
			};
			const onCustomColor = (hex) => {
				pendingColor.current = hex;
				if (colorTimer.current !== null) clearTimeout(colorTimer.current);
				colorTimer.current = setTimeout(flushColor, COLOR_COMMIT_DELAY);
			};
			const toggle = (next) => {
				if (busy) return;
				setBusy(true);
				store({ autoColorOnRun: next }).then(() => setBusy(false));
			};
			const swatch = ({ hex, key }) => (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: clsx("dft_colorSwatch", preferences.autoColor === hex && "dft_colorSwatchSelected"),
				"aria-label": t(`folder.color.${key}`),
				"aria-pressed": preferences.autoColor === hex,
				"data-dft-setting-color": hex,
				disabled: readOnly,
				style: { "--dft-dot": hex },
				onClick: () => pickColor(hex),
				children: (0, react_jsx_runtime.jsx)("span", { className: "dft_colorSwatchDot" })
			}, hex);
			const customSelected = !FOLDER_PALETTE.some((entry) => entry.hex === preferences.autoColor);
			const custom = (0, react_jsx_runtime.jsxs)("label", {
				className: clsx("dft_colorSwatch", "dft_colorSwatchCustom", customSelected && "dft_colorSwatchSelected"),
				title: t("folder.color.custom"),
				style: { "--dft-dot": preferences.autoColor },
				children: [(0, react_jsx_runtime.jsx)("span", { className: "dft_colorSwatchRing" }), (0, react_jsx_runtime.jsx)("input", {
					type: "color",
					className: "dft_colorInput",
					"aria-label": t("folder.color.custom"),
					disabled: readOnly,
					value: preferences.autoColor,
					onChange: (event) => {
						onCustomColor(event.target.value);
					}
				})]
			}, "custom");
			return (0, react_jsx_runtime.jsxs)("section", {
				className: "dft_settingsSection",
				"aria-label": t("settings.title"),
				children: [
					(0, react_jsx_runtime.jsx)("h2", { className: "dft_settingsHeading", children: t("settings.title") }),
					(0, react_jsx_runtime.jsxs)("div", {
						className: "dft_settingsGroup",
						children: [
							(0, react_jsx_runtime.jsx)("h3", { className: "dft_settingsGroupTitle", children: t("settings.group") }),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "dft_settingsCard",
								children: [
									(0, react_jsx_runtime.jsxs)("div", {
										className: "dft_settingsRow",
										children: [
											(0, react_jsx_runtime.jsxs)("div", {
												className: "dft_settingsRowText",
												children: [
													(0, react_jsx_runtime.jsx)("div", { className: "dft_settingsRowTitle", children: t("settings.autoColorOnRun.title") }),
													(0, react_jsx_runtime.jsx)("p", { className: "dft_settingsRowDescription", id: "dft-setting-auto-run-desc", children: t("settings.autoColorOnRun.description") })
												]
											}),
											(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
												checked: preferences.autoColorOnRun !== false,
												describedBy: "dft-setting-auto-run-desc",
												disabled: busy || readOnly,
												label: t("settings.autoColorOnRun.title"),
												onChange: toggle
											})
										]
									}),
									(0, react_jsx_runtime.jsxs)("div", {
										className: "dft_settingsRow",
										children: [
											(0, react_jsx_runtime.jsxs)("div", {
												className: "dft_settingsRowText",
												children: [
													(0, react_jsx_runtime.jsx)("div", { className: "dft_settingsRowTitle", children: t("settings.autoColor.title") }),
													(0, react_jsx_runtime.jsx)("p", { className: "dft_settingsRowDescription", id: "dft-setting-auto-color-desc", children: t("settings.autoColor.description") })
												]
											}),
											(0, react_jsx_runtime.jsxs)("div", {
												className: "dft_settingsColors",
												role: "group",
												"aria-label": t("settings.autoColor.title"),
												"aria-describedby": "dft-setting-auto-color-desc",
												children: [...FOLDER_PALETTE.map(swatch), custom, (0, react_jsx_runtime.jsx)("span", {
													className: "dft_settingsColorValue",
													children: preferences.autoColor
												}, "value")]
											})
										]
									})
								]
							})
						]
					}),
					failed && (0, react_jsx_runtime.jsx)("p", { className: "dft_settingsError", role: "alert", children: t("settings.saveFailed") })
				]
			});
		}
		//#endregion
		function apply(ctx) {
			const sessions = ctx.get("sessions");
			const workspaces = ctx.get("workspaces");
			const folderTreeSource = createFolderTreeSource();
			const viewHandle = createWorkspaceViewStore();
			const viewInstance = viewHandle.create();
			const viewStore = {
				...viewHandle,
				create: () => viewInstance
			};
			const rowToast = (0, _deepseek_ai_dsh_client_store.createSnapshotStore)(null);
			let toastSeq = 0;
			const notify = (toast) => {
				rowToast.set({
					...toast,
					seq: ++toastSeq
				});
			};
			// Navigation must go through the service the rest of the app reads: the
			// Conversation panel subscribes to the shipped "uiWorkspace" instance's
			// selection store, so opening a Session on a second instance would move a
			// store nobody is watching (clicking a Session would appear to do nothing).
			// Our own view store stays local; only this service is shared.
			const uiWorkspace = new Proxy({}, {
				get(_target, property) {
					const shared = ctx.get("uiWorkspace");
					const value = shared[property];
					return typeof value === "function" ? value.bind(shared) : value;
				}
			});
			ctx.effect(() => ctx.locale.register(NS, {
				zh,
				en
			}), "ui-workspace: dictionaries");
			const shortcutControls = createWorkspaceShortcutControls();
			const searchSessions = async (query, options, signal) => {
				const result = await folderTreeSource.search({
					query,
					mode: options?.mode ?? "sessions",
					...(options?.sessionIds === void 0 ? {} : { sessionIds: options.sessionIds }),
					...(options?.limit === void 0 ? {} : { limit: options.limit })
				}, signal);
				if (result?.ok !== true) throw new Error(result?.error ?? "搜索失败");
				return result;
			};
			const flowSource = (hole) => ({
				getSnapshot: () => ctx.slots.entries(hole).length > 0,
				subscribe: (listener) => ctx.slots.subscribe(hole, listener)
			});
			const browserFlowSource = flowSource("dsh-folder-tree.directoryFlow");
			const hostInfo = {
				getSnapshot: () => ctx.remote.$host,
				subscribe: (listener) => ctx.on("connection/reset", listener)
			};
			const pickerFlowSource = flowSource("conversation.hero.workspace.directoryFlow");
			const openSession = (sessionId) => {
				uiWorkspace.openSession(sessionId);
			};
			const pinnedSet = derive(workspaces.list, (snapshot) => new Set(snapshot.pinnedSessionIds));
			const archivedSet = derive(workspaces.list, (snapshot) => new Set(snapshot.archivedSessionIds));
			const renameRequest = derive(shortcutControls.state, (state) => state.renameTarget);
			const archiveRequest = (0, _deepseek_ai_dsh_client_store.createSnapshotStore)(null);
			const requestSessionRename = shortcutControls.rename;
			const unarchiveSession = (sessionId) => {
				uiWorkspace.unarchiveSession(sessionId).catch((reason) => {
					console.warn("session unarchive rejected:", reason);
				});
			};
			const renameSession = async (sessionId, title) => {
				const result = await sessions.using(sessionId, { source: "workspaceOperation" }, (reference) => reference.binding.session.rename(title));
				if (!result.ok) throw new Error(result.error.message);
			};
			const pinInjected = () => ({
				hooks: {
					pinned: pinnedSet,
					archived: archivedSet
				},
				pinSession: (sessionId) => {
					uiWorkspace.pinSession(sessionId).catch(() => {
						notify({ kind: "pinFailed" });
					});
				},
				unpinSession: (sessionId) => {
					uiWorkspace.unpinSession(sessionId).catch(() => {
						notify({ kind: "unpinFailed" });
					});
				}
			});
			const archiveInjected = () => ({
				hooks: { archived: archivedSet },
				archiveSession: (sessionId) => {
					uiWorkspace.archiveSession(sessionId).then(() => {
						notify({
							kind: "archived",
							sessionId
						});
					}).catch((reason) => {
						const activity = activeSessionRefusal(reason);
						if (activity === void 0) {
							console.warn("session archive rejected:", reason);
							return;
						}
						const displayTitle = sessions.list.getSnapshot().byId[sessionId]?.displayTitle ?? sessionId;
						archiveRequest.set({
							sessionId,
							displayTitle,
							activity
						});
					});
				},
				unarchiveSession
			});
			// Shortcut ids are global: the shipped ui-workspace apply already owns
			// "session.new"/"session.search"/"workspace.add" and a second registration throws
			// `Duplicate shortcut command`. Keep the factory unused rather than steal the ids.
			void installWorkspaceShortcuts;
			const archiveConfirmInjected = () => ({
				hooks: { archiveRequest },
				settleSessionArchive: () => {
					archiveRequest.set(null);
				},
				stopAndArchiveSession: async (sessionId) => {
					await uiWorkspace.archiveSession(sessionId, { stopActivity: true });
					notify({
						kind: "stoppedAndArchived",
						sessionId
					});
				}
			});
			const forkInjected = () => ({ forkSession: (sessionId) => {
				uiWorkspace.forkSession(sessionId, (childId) => {
					ctx.get("productAnalytics")?.track("branch_session_click", {
						session_id: childId,
						parent_session_id: sessionId,
						click_position: "sidebar"
					});
				}, { allowMigration: false }).catch((error) => {
					if (error instanceof Error && error.name === "SessionForkError" && error.rpcError.code === "session/migration-required") notify({
						kind: "forkRequiresOpen",
						sessionId
					});
				});
			} });
			const sessionIdInjected = () => ({ copySessionId: async (sessionId) => {
				notify({ kind: await (0, _deepseek_ai_dsh_client_ui_primitives.writeClipboard)(sessionId) ? "sessionIdCopied" : "sessionIdCopyFailed" });
			} });
			const renameInjected = () => ({ requestSessionRename });
			const sessionColorInjected = () => ({
				requestSessionColor,
				sessionColor: (sessionId) => sessionColorApi.get(sessionId)
			});
			const renameDialogInjected = () => ({
				hooks: { renameRequest },
				settleSessionRename: shortcutControls.closeRename,
				renameSession
			});
			registerToasts(ctx, viewStore, {
				undoArchive: unarchiveSession,
				showArchived: () => {
					viewInstance.actions.setArchivedFilter("show");
				},
				openForkSource: (sessionId) => {
					if (workspaces.list.getSnapshot().archivedSessionIds.includes(sessionId)) {
						notify({ kind: "archivedNotOpenable" });
						return;
					}
					openSession(sessionId);
				}
			});
			const rowToastInjected = () => ({
				hooks: { toast: rowToast },
				dismissToast: () => {
					rowToast.set(null);
				}
			});
			const browserInjected = () => ({
				folderTree: folderTreeSource,
				getCurrentSession: () => {
					try {
						return ctx.get("uiWorkspace")?.selection?.getSnapshot()?.sessionId ?? null;
					} catch {
						return null;
					}
				},
				startSession: (workspaceId, options) => {
					uiWorkspace.startSession(workspaceId, options);
				},
				open: openSession,
				searchSessions,
				searchResultLimit: sessions.searchResultLimit,
				requestSessionRename,
				notifyArchivedNotOpenable: () => {
					notify({ kind: "archivedNotOpenable" });
				},
				renameWorkspace: async (workspaceId, title) => {
					await workspaces.rename(workspaceId, title);
				},
				deleteWorkspace: async (workspaceId) => {
					await workspaces.delete(workspaceId);
				},
				insertWorkspaceBefore: async (workspaceId, beforeWorkspaceId) => {
					await workspaces.insertBefore(workspaceId, beforeWorkspaceId);
				},
				unarchiveSession: async (sessionId) => {
					await uiWorkspace.unarchiveSession(sessionId);
				},
				createWorkspace: (input) => workspaces.create(input),
				requestSearch: shortcutControls.search,
				requestAddWorkspace: shortcutControls.add,
				closeAddWorkspace: shortcutControls.closeAdd,
				setDirectoryBusy: shortcutControls.directoryBusy,
				hooks: {
					directoryFlow: browserFlowSource,
					hostInfo,
					workspaceShortcuts: shortcutControls.state,
					shortcuts: ctx.shortcuts.catalog
				}
			});
			const pickerInjected = () => ({
				createWorkspace: (input) => workspaces.create(input),
				hooks: { directoryFlow: pickerFlowSource }
			});
			ctx.slots.inject("sidebar.workspaces", () => ctx.slots.register({
				name: "sidebar.workspaces",
				children: {
					"dsh-folder-tree.directoryFlow": {
						kind: "single",
						scope: "root"
					},
					"dsh-folder-tree.session.menu.item": {
						kind: "list",
						scope: "root",
						inject: { hooks: {
							menuOpenState: menuOpenStateFactory,
							shortcuts: ctx.shortcuts.catalog
						} }
					},
					"dsh-folder-tree.session.row.action": {
						kind: "list",
						scope: "root"
					},
					"dsh-folder-tree.session.row.leading": {
						kind: "list",
						scope: "root"
					},
					"dsh-folder-tree.session.row.hover": {
						kind: "list",
						scope: "root"
					}
				},
				store: viewStore,
				inject: browserInjected,
				priority: -1,
				locale: NS
			}, WorkspaceBrowser));
			ctx.slots.inject("dsh-folder-tree.directoryFlow", function* () {
				yield ctx.slots.register({
					name: "dsh-folder-tree.directoryFlow",
					inject: () => ({ pick: () => uiWorkspace.pickDirectory() })
				}, NativeDirectoryFlow);
			});
			ctx.slots.inject("dsh-folder-tree.session.menu.item", function* () {
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.menu.item",
					id: "pin",
					order: 100,
					locale: NS,
					inject: pinInjected
				}, PinSessionMenuItem);
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.menu.item",
					id: "rename",
					order: 200,
					locale: NS,
					inject: renameInjected
				}, RenameSessionMenuItem);
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.menu.item",
					id: "color",
					order: 250,
					locale: NS,
					inject: sessionColorInjected
				}, SessionColorMenuItem);
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.menu.item",
					id: "reveal-session",
					order: 260,
					locale: NS,
					inject: () => ({ requestSessionReveal: (sessionId) => folderTreeSource.requestSessionReveal(sessionId) })
				}, RevealSessionInWorkspaceMenuItem);
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.menu.item",
					id: "move-workspace",
					order: 275,
					locale: NS,
					inject: () => ({ requestWorkspaceMove: (sessionId) => folderTreeSource.requestWorkspaceMove(sessionId) })
				}, MoveSessionToWorkspaceMenuItem);
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.menu.item",
					id: "fork",
					order: 300,
					locale: NS,
					inject: forkInjected
				}, ForkSessionMenuItem);
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.menu.item",
					id: "archive",
					order: 400,
					locale: NS,
					inject: archiveInjected
				}, ArchiveSessionMenuItem);
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.menu.item",
					id: "delete-session",
					order: 425,
					locale: NS,
					inject: () => ({ requestSessionDelete: (sessionId) => folderTreeSource.requestSessionDelete(sessionId) })
				}, DeleteSessionMenuItem);
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.menu.item",
					id: "session-id",
					order: 450,
					locale: NS,
					inject: sessionIdInjected
				}, SessionIdMenuItem);
			});
			ctx.slots.inject("dsh-folder-tree.session.row.action", function* () {
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.row.action",
					id: "archive",
					order: 100,
					locale: NS,
					inject: archiveInjected
				}, ArchiveSessionRowButton);
				yield ctx.slots.register({
					name: "dsh-folder-tree.session.row.action",
					id: "pin",
					order: 200,
					locale: NS,
					inject: pinInjected
				}, PinSessionRowButton);
			});
			ctx.slots.inject("shell.overlay", function* () {
				yield ctx.slots.register({
					name: "shell.overlay",
					id: "dsh-folder-tree.session-color",
					locale: NS
				}, SessionColorOverlay);
				yield ctx.slots.register({
					name: "shell.overlay",
					id: "dsh-folder-tree.session-rename",
					locale: NS,
					inject: renameDialogInjected
				}, SessionRenameDialog);
				yield ctx.slots.register({
					name: "shell.overlay",
					id: "dsh-folder-tree.session-archive",
					locale: NS,
					inject: archiveConfirmInjected
				}, SessionArchiveConfirmDialog);
				yield ctx.slots.register({
					name: "shell.overlay",
					id: "dsh-folder-tree.row-toast",
					inject: rowToastInjected,
					children: { "dsh-folder-tree.toast": {
						kind: "keyed",
						scope: "root"
					} }
				}, RowActionToast);
			});
			ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: "dsh-folder-tree",
				order: 43,
				label: () => ctx.locale.bind(NS)("settings.title"),
				locale: NS,
				inject: () => ({ folderTree: folderTreeSource })
			}, FolderTreeSettingsSection));
		}
		/**
		* The activity a Host `workspace/session-active` refusal reported, or nothing
		* for any other failure. The class identity check goes by name: client plugin
		* bundles do not share error-class identity.
		*/
		function activeSessionRefusal(reason) {
			if (!(reason instanceof Error) || reason.name !== "WorkspaceArchiveError") return void 0;
			const { rpcError } = reason;
			return rpcError.code === "workspace/session-active" ? rpcError.details.activity : void 0;
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map
