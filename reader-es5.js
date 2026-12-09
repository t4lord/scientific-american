/* iOS 9 / Safari 9 Polyfills */
(function () {
  if (typeof Object.assign !== 'function') {
    Object.assign = function (target) {
      if (target == null) throw new TypeError('Cannot convert undefined or null to object');
      var to = Object(target);
      for (var i = 1; i < arguments.length; i++) {
        var next = arguments[i];
        if (next != null) {
          for (var key in next) {
            if (Object.prototype.hasOwnProperty.call(next, key)) to[key] = next[key];
          }
        }
      }
      return to;
    };
  }
  if (typeof Array.from !== 'function') {
    Array.from = function (list, mapFn, thisArg) {
      var out = [];
      if (list == null) return out;
      if (typeof list.length === 'number') {
        for (var i = 0; i < list.length; i++) {
          out.push(mapFn ? mapFn.call(thisArg, list[i], i) : list[i]);
        }
        return out;
      }
      if (typeof list.forEach === 'function') {
        var idx = 0;
        list.forEach(function (v) {
          out.push(mapFn ? mapFn.call(thisArg, v, idx++) : v);
        });
        return out;
      }
      if (typeof Symbol === 'function' && Symbol.iterator && typeof list[Symbol.iterator] === 'function') {
        var it = list[Symbol.iterator]();
        var step;
        var k = 0;
        while (!(step = it.next()).done) {
          out.push(mapFn ? mapFn.call(thisArg, step.value, k++) : step.value);
        }
      }
      return out;
    };
  }
  if (!Array.prototype.includes) {
    Array.prototype.includes = function (item, fromIndex) {
      return this.indexOf(item, fromIndex) !== -1;
    };
  }
  if (typeof NodeList !== 'undefined' && NodeList.prototype && !NodeList.prototype.forEach) {
    NodeList.prototype.forEach = Array.prototype.forEach;
  }
  function addAppendPrepend(protos) {
    for (var p = 0; p < protos.length; p++) {
      var proto = protos[p];
      if (!proto) continue;
      if (!proto.append) {
        proto.append = function () {
          var frag = document.createDocumentFragment();
          for (var i = 0; i < arguments.length; i++) {
            var item = arguments[i];
            frag.appendChild(item instanceof Node ? item : document.createTextNode(String(item)));
          }
          this.appendChild(frag);
        };
      }
      if (!proto.prepend) {
        proto.prepend = function () {
          var frag = document.createDocumentFragment();
          for (var i = 0; i < arguments.length; i++) {
            var item = arguments[i];
            frag.appendChild(item instanceof Node ? item : document.createTextNode(String(item)));
          }
          this.insertBefore(frag, this.firstChild);
        };
      }
      if (!proto.replaceChildren) {
        proto.replaceChildren = function () {
          while (this.firstChild) this.removeChild(this.firstChild);
          if (arguments.length) this.append.apply(this, arguments);
        };
      }
      if (!proto.remove) {
        proto.remove = function () {
          if (this.parentNode) this.parentNode.removeChild(this);
        };
      }
    }
  }
  if (typeof Element !== 'undefined') {
    addAppendPrepend([Element.prototype, typeof DocumentFragment !== 'undefined' ? DocumentFragment.prototype : null]);
  }
  if (typeof window.Intl === 'undefined' || typeof window.Intl.NumberFormat !== 'function') {
    var arabicDigits = ['\u0660','\u0661','\u0662','\u0663','\u0664','\u0665','\u0666','\u0667','\u0668','\u0669'];
    window.Intl = window.Intl || {};
    window.Intl.NumberFormat = function (locale) {
      var isAr = String(locale || '').indexOf('ar') === 0;
      return {
        format: function (n) {
          var s = String(n);
          if (!isAr) return s;
          return s.replace(/[0-9]/g, function (d) { return arabicDigits[Number(d)]; });
        }
      };
    };
  }
  if (typeof window.URLSearchParams !== 'function') {
    window.URLSearchParams = function (init) {
      this._pairs = [];
      if (typeof init === 'string') {
        var q = init.charAt(0) === '?' ? init.slice(1) : init;
        if (q) {
          var parts = q.split('&');
          for (var i = 0; i < parts.length; i++) {
            var idx = parts[i].indexOf('=');
            var k = idx === -1 ? parts[i] : parts[i].slice(0, idx);
            var v = idx === -1 ? '' : parts[i].slice(idx + 1);
            this._pairs.push([decodeURIComponent(k.replace(/\+/g, ' ')), decodeURIComponent(v.replace(/\+/g, ' '))]);
          }
        }
      } else if (init && typeof init === 'object') {
        for (var key in init) {
          if (Object.prototype.hasOwnProperty.call(init, key)) this._pairs.push([key, String(init[key])]);
        }
      }
    };
    window.URLSearchParams.prototype.get = function (k) {
      for (var i = 0; i < this._pairs.length; i++) if (this._pairs[i][0] === k) return this._pairs[i][1];
      return null;
    };
    window.URLSearchParams.prototype.has = function (k) {
      return this.get(k) !== null;
    };
    window.URLSearchParams.prototype.set = function (k, v) {
      for (var i = 0; i < this._pairs.length; i++) {
        if (this._pairs[i][0] === k) { this._pairs[i][1] = String(v); return; }
      }
      this._pairs.push([k, String(v)]);
    };
    window.URLSearchParams.prototype.toString = function () {
      var out = [];
      for (var i = 0; i < this._pairs.length; i++) {
        out.push(encodeURIComponent(this._pairs[i][0]) + '=' + encodeURIComponent(this._pairs[i][1]));
      }
      return out.join('&');
    };
  }
  if (typeof window.ResizeObserver !== 'function') {
    window.ResizeObserver = function (cb) {
      this._cb = cb;
      this._targets = [];
      var self = this;
      window.addEventListener('resize', function () {
        if (self._targets.length) self._cb(self._targets.map(function (t) { return { target: t }; }));
      });
    };
    window.ResizeObserver.prototype.observe = function (target) {
      if (this._targets.indexOf(target) === -1) this._targets.push(target);
      var self = this;
      setTimeout(function () { self._cb([{ target: target }]); }, 0);
    };
    window.ResizeObserver.prototype.unobserve = function (target) {
      var idx = this._targets.indexOf(target);
      if (idx !== -1) this._targets.splice(idx, 1);
    };
    window.ResizeObserver.prototype.disconnect = function () {
      this._targets = [];
    };
  }
  if (typeof window.fetch !== 'function') {
    window.fetch = function (url, opts) {
      opts = opts || {};
      return new Promise(function (resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open(opts.method || 'GET', url, true);
        if (opts.headers) {
          for (var h in opts.headers) {
            if (Object.prototype.hasOwnProperty.call(opts.headers, h)) {
              xhr.setRequestHeader(h, opts.headers[h]);
            }
          }
        }
        xhr.onload = function () {
          var status = xhr.status === 0 ? 200 : xhr.status;
          var text = xhr.responseText || '';
          resolve({
            ok: status >= 200 && status < 300,
            status: status,
            statusText: xhr.statusText || '',
            text: function () { return Promise.resolve(text); },
            json: function () {
              return new Promise(function (res, rej) {
                try { res(JSON.parse(text)); } catch (e) { rej(e); }
              });
            }
          });
        };
        xhr.onerror = function () { reject(new TypeError('Network request failed')); };
        xhr.send(opts.body || null);
      });
    };
  }
  if (!Array.prototype.find) {
    Array.prototype.find = function (predicate, thisArg) {
      if (this == null) throw new TypeError("Array.prototype.find called on null or undefined");
      if (typeof predicate !== "function") throw new TypeError("predicate must be a function");
      var list = Object(this);
      var length = list.length >>> 0;
      for (var i = 0; i < length; i++) {
        if (i in list && predicate.call(thisArg, list[i], i, list)) return list[i];
      }
      return undefined;
    };
  }
  if (!Array.prototype.findIndex) {
    Array.prototype.findIndex = function (predicate, thisArg) {
      if (this == null) throw new TypeError("Array.prototype.findIndex called on null or undefined");
      if (typeof predicate !== "function") throw new TypeError("predicate must be a function");
      var list = Object(this);
      var length = list.length >>> 0;
      for (var i = 0; i < length; i++) {
        if (i in list && predicate.call(thisArg, list[i], i, list)) return i;
      }
      return -1;
    };
  }
})();

/**
 * Copyright (c) 2014-present, Facebook, Inc.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

var runtime = (function (exports) {
  "use strict";

  var Op = Object.prototype;
  var hasOwn = Op.hasOwnProperty;
  var defineProperty = Object.defineProperty || function (obj, key, desc) { obj[key] = desc.value; };
  var undefined; // More compressible than void 0.
  var $Symbol = typeof Symbol === "function" ? Symbol : {};
  var iteratorSymbol = $Symbol.iterator || "@@iterator";
  var asyncIteratorSymbol = $Symbol.asyncIterator || "@@asyncIterator";
  var toStringTagSymbol = $Symbol.toStringTag || "@@toStringTag";

  function define(obj, key, value) {
    Object.defineProperty(obj, key, {
      value: value,
      enumerable: true,
      configurable: true,
      writable: true
    });
    return obj[key];
  }
  try {
    // IE 8 has a broken Object.defineProperty that only works on DOM objects.
    define({}, "");
  } catch (err) {
    define = function(obj, key, value) {
      return obj[key] = value;
    };
  }

  function wrap(innerFn, outerFn, self, tryLocsList) {
    // If outerFn provided and outerFn.prototype is a Generator, then outerFn.prototype instanceof Generator.
    var protoGenerator = outerFn && outerFn.prototype instanceof Generator ? outerFn : Generator;
    var generator = Object.create(protoGenerator.prototype);
    var context = new Context(tryLocsList || []);

    // The ._invoke method unifies the implementations of the .next,
    // .throw, and .return methods.
    defineProperty(generator, "_invoke", { value: makeInvokeMethod(innerFn, self, context) });

    return generator;
  }
  exports.wrap = wrap;

  // Try/catch helper to minimize deoptimizations. Returns a completion
  // record like context.tryEntries[i].completion. This interface could
  // have been (and was previously) designed to take a closure to be
  // invoked without arguments, but in all the cases we care about we
  // already have an existing method we want to call, so there's no need
  // to create a new function object. We can even get away with assuming
  // the method takes exactly one argument, since that happens to be true
  // in every case, so we don't have to touch the arguments object. The
  // only additional allocation required is the completion record, which
  // has a stable shape and so hopefully should be cheap to allocate.
  function tryCatch(fn, obj, arg) {
    try {
      return { type: "normal", arg: fn.call(obj, arg) };
    } catch (err) {
      return { type: "throw", arg: err };
    }
  }

  var GenStateSuspendedStart = "suspendedStart";
  var GenStateSuspendedYield = "suspendedYield";
  var GenStateExecuting = "executing";
  var GenStateCompleted = "completed";

  // Returning this object from the innerFn has the same effect as
  // breaking out of the dispatch switch statement.
  var ContinueSentinel = {};

  // Dummy constructor functions that we use as the .constructor and
  // .constructor.prototype properties for functions that return Generator
  // objects. For full spec compliance, you may wish to configure your
  // minifier not to mangle the names of these two functions.
  function Generator() {}
  function GeneratorFunction() {}
  function GeneratorFunctionPrototype() {}

  // This is a polyfill for %IteratorPrototype% for environments that
  // don't natively support it.
  var IteratorPrototype = {};
  define(IteratorPrototype, iteratorSymbol, function () {
    return this;
  });

  var getProto = Object.getPrototypeOf;
  var NativeIteratorPrototype = getProto && getProto(getProto(values([])));
  if (NativeIteratorPrototype &&
      NativeIteratorPrototype !== Op &&
      hasOwn.call(NativeIteratorPrototype, iteratorSymbol)) {
    // This environment has a native %IteratorPrototype%; use it instead
    // of the polyfill.
    IteratorPrototype = NativeIteratorPrototype;
  }

  var Gp = GeneratorFunctionPrototype.prototype =
    Generator.prototype = Object.create(IteratorPrototype);
  GeneratorFunction.prototype = GeneratorFunctionPrototype;
  defineProperty(Gp, "constructor", { value: GeneratorFunctionPrototype, configurable: true });
  defineProperty(
    GeneratorFunctionPrototype,
    "constructor",
    { value: GeneratorFunction, configurable: true }
  );
  GeneratorFunction.displayName = define(
    GeneratorFunctionPrototype,
    toStringTagSymbol,
    "GeneratorFunction"
  );

  // Helper for defining the .next, .throw, and .return methods of the
  // Iterator interface in terms of a single ._invoke method.
  function defineIteratorMethods(prototype) {
    ["next", "throw", "return"].forEach(function(method) {
      define(prototype, method, function(arg) {
        return this._invoke(method, arg);
      });
    });
  }

  exports.isGeneratorFunction = function(genFun) {
    var ctor = typeof genFun === "function" && genFun.constructor;
    return ctor
      ? ctor === GeneratorFunction ||
        // For the native GeneratorFunction constructor, the best we can
        // do is to check its .name property.
        (ctor.displayName || ctor.name) === "GeneratorFunction"
      : false;
  };

  exports.mark = function(genFun) {
    if (Object.setPrototypeOf) {
      Object.setPrototypeOf(genFun, GeneratorFunctionPrototype);
    } else {
      genFun.__proto__ = GeneratorFunctionPrototype;
      define(genFun, toStringTagSymbol, "GeneratorFunction");
    }
    genFun.prototype = Object.create(Gp);
    return genFun;
  };

  // Within the body of any async function, `await x` is transformed to
  // `yield regeneratorRuntime.awrap(x)`, so that the runtime can test
  // `hasOwn.call(value, "__await")` to determine if the yielded value is
  // meant to be awaited.
  exports.awrap = function(arg) {
    return { __await: arg };
  };

  function AsyncIterator(generator, PromiseImpl) {
    function invoke(method, arg, resolve, reject) {
      var record = tryCatch(generator[method], generator, arg);
      if (record.type === "throw") {
        reject(record.arg);
      } else {
        var result = record.arg;
        var value = result.value;
        if (value &&
            typeof value === "object" &&
            hasOwn.call(value, "__await")) {
          return PromiseImpl.resolve(value.__await).then(function(value) {
            invoke("next", value, resolve, reject);
          }, function(err) {
            invoke("throw", err, resolve, reject);
          });
        }

        return PromiseImpl.resolve(value).then(function(unwrapped) {
          // When a yielded Promise is resolved, its final value becomes
          // the .value of the Promise<{value,done}> result for the
          // current iteration.
          result.value = unwrapped;
          resolve(result);
        }, function(error) {
          // If a rejected Promise was yielded, throw the rejection back
          // into the async generator function so it can be handled there.
          return invoke("throw", error, resolve, reject);
        });
      }
    }

    var previousPromise;

    function enqueue(method, arg) {
      function callInvokeWithMethodAndArg() {
        return new PromiseImpl(function(resolve, reject) {
          invoke(method, arg, resolve, reject);
        });
      }

      return previousPromise =
        // If enqueue has been called before, then we want to wait until
        // all previous Promises have been resolved before calling invoke,
        // so that results are always delivered in the correct order. If
        // enqueue has not been called before, then it is important to
        // call invoke immediately, without waiting on a callback to fire,
        // so that the async generator function has the opportunity to do
        // any necessary setup in a predictable way. This predictability
        // is why the Promise constructor synchronously invokes its
        // executor callback, and why async functions synchronously
        // execute code before the first await. Since we implement simple
        // async functions in terms of async generators, it is especially
        // important to get this right, even though it requires care.
        previousPromise ? previousPromise.then(
          callInvokeWithMethodAndArg,
          // Avoid propagating failures to Promises returned by later
          // invocations of the iterator.
          callInvokeWithMethodAndArg
        ) : callInvokeWithMethodAndArg();
    }

    // Define the unified helper method that is used to implement .next,
    // .throw, and .return (see defineIteratorMethods).
    defineProperty(this, "_invoke", { value: enqueue });
  }

  defineIteratorMethods(AsyncIterator.prototype);
  define(AsyncIterator.prototype, asyncIteratorSymbol, function () {
    return this;
  });
  exports.AsyncIterator = AsyncIterator;

  // Note that simple async functions are implemented on top of
  // AsyncIterator objects; they just return a Promise for the value of
  // the final result produced by the iterator.
  exports.async = function(innerFn, outerFn, self, tryLocsList, PromiseImpl) {
    if (PromiseImpl === void 0) PromiseImpl = Promise;

    var iter = new AsyncIterator(
      wrap(innerFn, outerFn, self, tryLocsList),
      PromiseImpl
    );

    return exports.isGeneratorFunction(outerFn)
      ? iter // If outerFn is a generator, return the full iterator.
      : iter.next().then(function(result) {
          return result.done ? result.value : iter.next();
        });
  };

  function makeInvokeMethod(innerFn, self, context) {
    var state = GenStateSuspendedStart;

    return function invoke(method, arg) {
      if (state === GenStateExecuting) {
        throw new Error("Generator is already running");
      }

      if (state === GenStateCompleted) {
        if (method === "throw") {
          throw arg;
        }

        // Be forgiving, per GeneratorResume behavior specified since ES2015:
        // ES2015 spec, step 3: https://262.ecma-international.org/6.0/#sec-generatorresume
        // Latest spec, step 2: https://tc39.es/ecma262/#sec-generatorresume
        return doneResult();
      }

      context.method = method;
      context.arg = arg;

      while (true) {
        var delegate = context.delegate;
        if (delegate) {
          var delegateResult = maybeInvokeDelegate(delegate, context);
          if (delegateResult) {
            if (delegateResult === ContinueSentinel) continue;
            return delegateResult;
          }
        }

        if (context.method === "next") {
          // Setting context._sent for legacy support of Babel's
          // function.sent implementation.
          context.sent = context._sent = context.arg;

        } else if (context.method === "throw") {
          if (state === GenStateSuspendedStart) {
            state = GenStateCompleted;
            throw context.arg;
          }

          context.dispatchException(context.arg);

        } else if (context.method === "return") {
          context.abrupt("return", context.arg);
        }

        state = GenStateExecuting;

        var record = tryCatch(innerFn, self, context);
        if (record.type === "normal") {
          // If an exception is thrown from innerFn, we leave state ===
          // GenStateExecuting and loop back for another invocation.
          state = context.done
            ? GenStateCompleted
            : GenStateSuspendedYield;

          if (record.arg === ContinueSentinel) {
            continue;
          }

          return {
            value: record.arg,
            done: context.done
          };

        } else if (record.type === "throw") {
          state = GenStateCompleted;
          // Dispatch the exception by looping back around to the
          // context.dispatchException(context.arg) call above.
          context.method = "throw";
          context.arg = record.arg;
        }
      }
    };
  }

  // Call delegate.iterator[context.method](context.arg) and handle the
  // result, either by returning a { value, done } result from the
  // delegate iterator, or by modifying context.method and context.arg,
  // setting context.delegate to null, and returning the ContinueSentinel.
  function maybeInvokeDelegate(delegate, context) {
    var methodName = context.method;
    var method = delegate.iterator[methodName];
    if (method === undefined) {
      // A .throw or .return when the delegate iterator has no .throw
      // method, or a missing .next method, always terminate the
      // yield* loop.
      context.delegate = null;

      // Note: ["return"] must be used for ES3 parsing compatibility.
      if (methodName === "throw" && delegate.iterator["return"]) {
        // If the delegate iterator has a return method, give it a
        // chance to clean up.
        context.method = "return";
        context.arg = undefined;
        maybeInvokeDelegate(delegate, context);

        if (context.method === "throw") {
          // If maybeInvokeDelegate(context) changed context.method from
          // "return" to "throw", let that override the TypeError below.
          return ContinueSentinel;
        }
      }
      if (methodName !== "return") {
        context.method = "throw";
        context.arg = new TypeError(
          "The iterator does not provide a '" + methodName + "' method");
      }

      return ContinueSentinel;
    }

    var record = tryCatch(method, delegate.iterator, context.arg);

    if (record.type === "throw") {
      context.method = "throw";
      context.arg = record.arg;
      context.delegate = null;
      return ContinueSentinel;
    }

    var info = record.arg;

    if (! info) {
      context.method = "throw";
      context.arg = new TypeError("iterator result is not an object");
      context.delegate = null;
      return ContinueSentinel;
    }

    if (info.done) {
      // Assign the result of the finished delegate to the temporary
      // variable specified by delegate.resultName (see delegateYield).
      context[delegate.resultName] = info.value;

      // Resume execution at the desired location (see delegateYield).
      context.next = delegate.nextLoc;

      // If context.method was "throw" but the delegate handled the
      // exception, let the outer generator proceed normally. If
      // context.method was "next", forget context.arg since it has been
      // "consumed" by the delegate iterator. If context.method was
      // "return", allow the original .return call to continue in the
      // outer generator.
      if (context.method !== "return") {
        context.method = "next";
        context.arg = undefined;
      }

    } else {
      // Re-yield the result returned by the delegate method.
      return info;
    }

    // The delegate iterator is finished, so forget it and continue with
    // the outer generator.
    context.delegate = null;
    return ContinueSentinel;
  }

  // Define Generator.prototype.{next,throw,return} in terms of the
  // unified ._invoke helper method.
  defineIteratorMethods(Gp);

  define(Gp, toStringTagSymbol, "Generator");

  // A Generator should always return itself as the iterator object when the
  // @@iterator function is called on it. Some browsers' implementations of the
  // iterator prototype chain incorrectly implement this, causing the Generator
  // object to not be returned from this call. This ensures that doesn't happen.
  // See https://github.com/facebook/regenerator/issues/274 for more details.
  define(Gp, iteratorSymbol, function() {
    return this;
  });

  define(Gp, "toString", function() {
    return "[object Generator]";
  });

  function pushTryEntry(locs) {
    var entry = { tryLoc: locs[0] };

    if (1 in locs) {
      entry.catchLoc = locs[1];
    }

    if (2 in locs) {
      entry.finallyLoc = locs[2];
      entry.afterLoc = locs[3];
    }

    this.tryEntries.push(entry);
  }

  function resetTryEntry(entry) {
    var record = entry.completion || {};
    record.type = "normal";
    delete record.arg;
    entry.completion = record;
  }

  function Context(tryLocsList) {
    // The root entry object (effectively a try statement without a catch
    // or a finally block) gives us a place to store values thrown from
    // locations where there is no enclosing try statement.
    this.tryEntries = [{ tryLoc: "root" }];
    tryLocsList.forEach(pushTryEntry, this);
    this.reset(true);
  }

  exports.keys = function(val) {
    var object = Object(val);
    var keys = [];
    for (var key in object) {
      keys.push(key);
    }
    keys.reverse();

    // Rather than returning an object with a next method, we keep
    // things simple and return the next function itself.
    return function next() {
      while (keys.length) {
        var key = keys.pop();
        if (key in object) {
          next.value = key;
          next.done = false;
          return next;
        }
      }

      // To avoid creating an additional object, we just hang the .value
      // and .done properties off the next function object itself. This
      // also ensures that the minifier will not anonymize the function.
      next.done = true;
      return next;
    };
  };

  function values(iterable) {
    if (iterable != null) {
      var iteratorMethod = iterable[iteratorSymbol];
      if (iteratorMethod) {
        return iteratorMethod.call(iterable);
      }

      if (typeof iterable.next === "function") {
        return iterable;
      }

      if (!isNaN(iterable.length)) {
        var i = -1, next = function next() {
          while (++i < iterable.length) {
            if (hasOwn.call(iterable, i)) {
              next.value = iterable[i];
              next.done = false;
              return next;
            }
          }

          next.value = undefined;
          next.done = true;

          return next;
        };

        return next.next = next;
      }
    }

    throw new TypeError(typeof iterable + " is not iterable");
  }
  exports.values = values;

  function doneResult() {
    return { value: undefined, done: true };
  }

  Context.prototype = {
    constructor: Context,

    reset: function(skipTempReset) {
      this.prev = 0;
      this.next = 0;
      // Resetting context._sent for legacy support of Babel's
      // function.sent implementation.
      this.sent = this._sent = undefined;
      this.done = false;
      this.delegate = null;

      this.method = "next";
      this.arg = undefined;

      this.tryEntries.forEach(resetTryEntry);

      if (!skipTempReset) {
        for (var name in this) {
          // Not sure about the optimal order of these conditions:
          if (name.charAt(0) === "t" &&
              hasOwn.call(this, name) &&
              !isNaN(+name.slice(1))) {
            this[name] = undefined;
          }
        }
      }
    },

    stop: function() {
      this.done = true;

      var rootEntry = this.tryEntries[0];
      var rootRecord = rootEntry.completion;
      if (rootRecord.type === "throw") {
        throw rootRecord.arg;
      }

      return this.rval;
    },

    dispatchException: function(exception) {
      if (this.done) {
        throw exception;
      }

      var context = this;
      function handle(loc, caught) {
        record.type = "throw";
        record.arg = exception;
        context.next = loc;

        if (caught) {
          // If the dispatched exception was caught by a catch block,
          // then let that catch block handle the exception normally.
          context.method = "next";
          context.arg = undefined;
        }

        return !! caught;
      }

      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        var record = entry.completion;

        if (entry.tryLoc === "root") {
          // Exception thrown outside of any try block that could handle
          // it, so set the completion value of the entire function to
          // throw the exception.
          return handle("end");
        }

        if (entry.tryLoc <= this.prev) {
          var hasCatch = hasOwn.call(entry, "catchLoc");
          var hasFinally = hasOwn.call(entry, "finallyLoc");

          if (hasCatch && hasFinally) {
            if (this.prev < entry.catchLoc) {
              return handle(entry.catchLoc, true);
            } else if (this.prev < entry.finallyLoc) {
              return handle(entry.finallyLoc);
            }

          } else if (hasCatch) {
            if (this.prev < entry.catchLoc) {
              return handle(entry.catchLoc, true);
            }

          } else if (hasFinally) {
            if (this.prev < entry.finallyLoc) {
              return handle(entry.finallyLoc);
            }

          } else {
            throw new Error("try statement without catch or finally");
          }
        }
      }
    },

    abrupt: function(type, arg) {
      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        if (entry.tryLoc <= this.prev &&
            hasOwn.call(entry, "finallyLoc") &&
            this.prev < entry.finallyLoc) {
          var finallyEntry = entry;
          break;
        }
      }

      if (finallyEntry &&
          (type === "break" ||
           type === "continue") &&
          finallyEntry.tryLoc <= arg &&
          arg <= finallyEntry.finallyLoc) {
        // Ignore the finally entry if control is not jumping to a
        // location outside the try/catch block.
        finallyEntry = null;
      }

      var record = finallyEntry ? finallyEntry.completion : {};
      record.type = type;
      record.arg = arg;

      if (finallyEntry) {
        this.method = "next";
        this.next = finallyEntry.finallyLoc;
        return ContinueSentinel;
      }

      return this.complete(record);
    },

    complete: function(record, afterLoc) {
      if (record.type === "throw") {
        throw record.arg;
      }

      if (record.type === "break" ||
          record.type === "continue") {
        this.next = record.arg;
      } else if (record.type === "return") {
        this.rval = this.arg = record.arg;
        this.method = "return";
        this.next = "end";
      } else if (record.type === "normal" && afterLoc) {
        this.next = afterLoc;
      }

      return ContinueSentinel;
    },

    finish: function(finallyLoc) {
      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        if (entry.finallyLoc === finallyLoc) {
          this.complete(entry.completion, entry.afterLoc);
          resetTryEntry(entry);
          return ContinueSentinel;
        }
      }
    },

    "catch": function(tryLoc) {
      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        if (entry.tryLoc === tryLoc) {
          var record = entry.completion;
          if (record.type === "throw") {
            var thrown = record.arg;
            resetTryEntry(entry);
          }
          return thrown;
        }
      }

      // The context.catch method must only be called with a location
      // argument that corresponds to a known catch block.
      throw new Error("illegal catch attempt");
    },

    delegateYield: function(iterable, resultName, nextLoc) {
      this.delegate = {
        iterator: values(iterable),
        resultName: resultName,
        nextLoc: nextLoc
      };

      if (this.method === "next") {
        // Deliberately forget the last sent value so that we don't
        // accidentally pass it on to the delegate.
        this.arg = undefined;
      }

      return ContinueSentinel;
    }
  };

  // Regardless of whether this script is executing as a CommonJS module
  // or not, return the runtime object so that we can declare the variable
  // regeneratorRuntime in the outer scope, which allows this module to be
  // injected easily by `bin/regenerator --include-runtime script.js`.
  return exports;

}(
  // If this script is executing as a CommonJS module, use module.exports
  // as the regeneratorRuntime namespace. Otherwise create a new empty
  // object. Either way, the resulting object will be used to initialize
  // the regeneratorRuntime variable at the top of this file.
  typeof module === "object" ? module.exports : {}
));

try {
  regeneratorRuntime = runtime;
} catch (accidentalStrictMode) {
  // This module should not be running in strict mode, so the above
  // assignment should always work unless something is misconfigured. Just
  // in case runtime.js accidentally runs in strict mode, in modern engines
  // we can explicitly access globalThis. In older engines we can escape
  // strict mode using a global Function call. This could conceivably fail
  // if a Content Security Policy forbids using Function, but in that case
  // the proper solution is to fix the accidental strict mode problem. If
  // you've misconfigured your bundler to force strict mode and applied a
  // CSP to forbid Function, and you're not willing to fix either of those
  // problems, please detail your unique predicament in a GitHub issue.
  if (typeof globalThis === "object") {
    globalThis.regeneratorRuntime = runtime;
  } else {
    Function("r", "regeneratorRuntime = r")(runtime);
  }
}


'use strict';

function _regeneratorValues(e) { if (null != e) { var t = e["function" == typeof Symbol && Symbol.iterator || "@@iterator"], r = 0; if (t) return t.call(e); if ("function" == typeof e.next) return e; if (!isNaN(e.length)) return { next: function next() { return e && r >= e.length && (e = void 0), { value: e && e[r++], done: !e }; } }; } throw new TypeError(typeof e + " is not iterable"); }
function _createForOfIteratorHelper(e, t) { var _n = "undefined" != typeof Symbol && e[Symbol.iterator] || e["@@iterator"]; if (!_n) { if (Array.isArray(e) || (_n = _unsupportedIterableToArray(e)) || t && e && "number" == typeof e.length) { _n && (e = _n); var o = 0, F = function F() {}; return { s: F, n: function n() { return o >= e.length ? { done: !0 } : { done: !1, value: e[o++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var a, u, i = !0; return { s: function s() { _n = _n.call(e); }, n: function n() { i = !0; var r = _n.next(); return r.done ? { done: !0 } : { value: r.value, done: i = !1 }; }, e: function e(r) { a = !0, u = r; }, f: function f() { try { i || null == _n.return || _n.return(); } finally { if (a) throw u; } } }; }
function _unsupportedIterableToArray(t, e) { if (t) { if ("string" == typeof t) return _arrayLikeToArray(t, e); var o = {}.toString.call(t).slice(8, -1); return "Object" === o && t.constructor && (o = t.constructor.name), "Map" === o || "Set" === o ? Array.from(t) : "Arguments" === o || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o) ? _arrayLikeToArray(t, e) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var r, e, o = "function" == typeof Symbol ? Symbol : {}, n = o.iterator || "@@iterator", a = o.toStringTag || "@@toStringTag"; function i(o, n, a, i) { var u = n && n.prototype instanceof Generator ? n : Generator, f = Object.create(u.prototype); return _regeneratorDefine2(f, "_invoke", function (t, o, n) { var a, i, u, f = 0, p = n || [], y = !1, G = { p: 0, n: 0, v: r, a: l, f: l.bind(r, 4), d: function d(t, e) { return a = t, i = 0, u = r, G.n = e, c; } }; function l(t, o) { for (i = t, u = o, e = 0; !y && f && !n && e < p.length; e++) { var n, a = p[e], l = G.p, F = a[2]; t > 3 ? (n = F === o) && (u = a[(i = a[4]) ? 5 : (i = 3, 3)], a[4] = a[5] = r) : a[0] <= l && ((n = t < 2 && l < a[1]) ? (i = 0, G.v = o, G.n = a[1]) : l < F && (n = t < 3 || a[0] > o || o > F) && (a[4] = t, a[5] = o, G.n = F, i = 0)); } if (n || t > 1) return c; throw y = !0, o; } return function (n, p, F) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && l(p, F), i = p, u = F; (e = i < 2 ? r : u) || !y;) { a || (i ? (i > 1 && (G.n = i < 3 ? -1 : u), l(i, u)) : G.v = u); try { if (f = 2, a) { if (i || (n = "next"), e = a[n]) { if (!(e = e.call(a, u))) throw TypeError("iterator result is not an object"); if (!e.done) return e; u = e.value, i < 2 && (i = 0); } else 1 === i && (e = a.return) && e.call(a), i < 2 && (u = TypeError("The iterator does not provide a '" + n + "' method"), i = 1); a = r; } else if ((e = (y = G.n < 0) ? u : t.call(o, G)) !== c) break; } catch (t) { a = r, i = 1, u = t; } finally { f = 1; } } return { value: e, done: y }; }; }(o, a, i), !0), f; } var c = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} e = Object.getPrototypeOf; var u = [][n] ? e(e([][n]())) : (_regeneratorDefine2(e = {}, n, function () { return this; }), e), f = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(u); function p(r) { return Object.setPrototypeOf ? Object.setPrototypeOf(r, GeneratorFunctionPrototype) : (r.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(r, a, "GeneratorFunction")), r.prototype = Object.create(f), r; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(f, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, a, "GeneratorFunction"), _regeneratorDefine2(f), _regeneratorDefine2(f, a, "Generator"), _regeneratorDefine2(f, n, function () { return this; }), _regeneratorDefine2(f, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: p }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(r) { for (var t = 1; t < arguments.length; t++) { var o = null != arguments[t] ? arguments[t] : {}; t % 2 ? ownKeys(Object(o), !0).forEach(function (t) { _defineProperty(r, t, o[t]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(r, Object.getOwnPropertyDescriptors(o)) : ownKeys(Object(o)).forEach(function (e) { Object.defineProperty(r, e, Object.getOwnPropertyDescriptor(o, e)); }); } return r; }
function _defineProperty(r, t, o) { return (t = _toPropertyKey(t)) in r ? Object.defineProperty(r, t, { value: o, enumerable: !0, configurable: !0, writable: !0 }) : r[t] = o, r; }
function _toPropertyKey(r) { var o = _toPrimitive(r, "string"); return "symbol" == typeof o ? o : o + ""; }
function _toPrimitive(t, e) { if ("object" != typeof t || !t) return t; var r; if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) { var i = r.call(t, e || "default"); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === e ? String : Number)(t); }
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(function () {});
}
var el = function el(id) {
  return document.getElementById(id);
};
var scan = el('scan');
var viewport = el('viewport');
var mark = el('highlight');
var numbers = new Intl.NumberFormat('ar');
var webpSupported = function () {
  try {
    var c = document.createElement('canvas');
    return Boolean(c.toDataURL && c.toDataURL('image/webp').indexOf('data:image/webp') === 0);
  } catch (_unused) {
    return true;
  }
}();
(function detectWebP() {
  if (!webpSupported) return;
  var img = new Image();
  img.onload = function () {
    var supported = img.width === 1 && img.height === 1;
    if (!supported && webpSupported) {
      webpSupported = false;
      if (issue) {
        buildSectionList();
        jump(current, true);
      }
    }
  };
  img.onerror = function () {
    if (webpSupported) {
      webpSupported = false;
      if (issue) {
        buildSectionList();
        jump(current, true);
      }
    }
  };
  img.src = 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=';
})();
function resolveImageUrl(src) {
  if (!src || webpSupported) return src;
  return String(src).replace(/\.webp(\?.*)?$/i, '.jpg$1');
}
var issue = null;
var current = 0;
var currentPub = 'qafilah';
var currentIssueNum = 1;
var adminPin = sessionStorage.getItem('waraq_admin_pin') || '';
var currentUser = localStorage.getItem('waraq_user') || '';
var currentUserPin = localStorage.getItem('waraq_user_pin') || '';
var currentUserRole = localStorage.getItem('waraq_user_role') || 'user';
var currentUserApproved = localStorage.getItem('waraq_user_approved') === '1';
if (currentUser && !/^\d{4}$/.test(currentUserPin)) {
  currentUser = '';
  currentUserPin = '';
  currentUserRole = 'user';
  currentUserApproved = false;
  localStorage.removeItem('waraq_user');
  localStorage.removeItem('waraq_user_pin');
  localStorage.removeItem('waraq_user_role');
  localStorage.removeItem('waraq_user_approved');
}
var userProgress = {};
var saveProgressTimer = null;
var allUsers = [];
var IDLE_TIMEOUT_MS = 10 * 60 * 1000;
var idleTimer = null;
var lastActivityAt = Date.now();
var idleLoggedOut = false;
var zoomedIn = false;
var adminEditMode = false;
var lensActive = false;
var LENS_ZOOM = 2.5;
var LENS_W = 320;
var LENS_H = 200;
var request = 0;
var wheelSum = 0;
var lastWheel = 0;
var consumed = false;
var lastStep = 0;
var pinchZoom = 1;
var panX = 0;
var panY = 0;
var pinchStartDist = 0;
var pinchStartZoom = 1;
var pinchMidX = 0;
var pinchMidY = 0;
var panStartX = 0;
var panStartY = 0;
var panBaseX = 0;
var panBaseY = 0;
var isPanning = false;
var MARK_ANCHOR = 0.3;
var mini = document.createElement('div');
mini.id = 'minimap';
mini.hidden = true;
mini.setAttribute('aria-hidden', 'true');
mini.innerHTML = '<img alt="" draggable="false"><div class="view"></div><div class="dot"></div>';
var miniImg = mini.querySelector('img');
var miniView = mini.querySelector('.view');
var miniDot = mini.querySelector('.dot');
var progress = document.createElement('div');
progress.id = 'progress';
viewport.append(mini, progress);
function pulse() {
  if (!mark || mark.hidden) return;
  mark.classList.remove('pulse');
  void mark.offsetWidth;
  mark.classList.add('pulse');
}
function frame() {
  if (!issue || !scan.complete || !scan.naturalWidth) return;
  var section = issue.sections[current];
  var w = viewport.clientWidth;
  var h = viewport.clientHeight;
  var imageW = scan.naturalWidth;
  var imageH = scan.naturalHeight;
  var fitScale = Math.min(w / imageW, h / imageH);
  var scale = fitScale * pinchZoom;
  function offset(size, imageSize, center, anchor) {
    var extent = imageSize * scale;
    if (extent <= size) return (size - extent) / 2;
    return Math.min(0, Math.max(size - extent, anchor === undefined ? size / 2 - extent * center : size * MARK_ANCHOR - extent * anchor));
  }
  function clampPan(val, size, extent) {
    if (extent <= size) return (size - extent) / 2;
    return Math.min(0, Math.max(size - extent, val));
  }
  var box = section.highlight;
  var x = pinchZoom > 1 ? clampPan(panX, w, imageW * scale) : offset(w, imageW, section.x);
  var y = pinchZoom > 1 ? clampPan(panY, h, imageH * scale) : offset(h, imageH, section.y, box ? box[1] + box[3] / 2 : undefined);
  if (pinchZoom > 1) {
    panX = x;
    panY = y;
  }
  if (mark) {
    mark.hidden = !box;
    if (box) {
      Object.assign(mark.style, {
        left: x + box[0] * imageW * scale + 'px',
        top: y + box[1] * imageH * scale + 'px',
        width: Math.max(box[2] * imageW * scale, 10) + 'px',
        height: Math.max(box[3] * imageH * scale, 10) + 'px'
      });
    }
  }
  var tf = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
  scan.style.webkitTransform = tf;
  scan.style.transform = tf;
  var extentW = imageW * scale;
  var extentH = imageH * scale;
  Object.assign(miniView.style, {
    left: (extentW <= w ? 0 : -x / extentW * 100) + '%',
    top: (extentH <= h ? 0 : -y / extentH * 100) + '%',
    width: Math.min(1, w / extentW) * 100 + '%',
    height: Math.min(1, h / extentH) * 100 + '%'
  });
  mini.hidden = !zoomedIn;
  miniDot.hidden = !box;
  if (box) {
    Object.assign(miniDot.style, {
      left: box[0] * 100 + '%',
      top: box[1] * 100 + '%',
      width: box[2] * 100 + '%',
      height: box[3] * 100 + '%'
    });
  }
}
function updateZoomButton() {
  var zoomBtn = el('zoom');
  zoomBtn.disabled = false;
  zoomBtn.textContent = '🔍';
  zoomBtn.title = lensActive ? 'إيقاف عدسة التكبير' : 'عدسة التكبير';
  zoomBtn.setAttribute('aria-pressed', String(lensActive));
}
function render(index) {
  if (!issue || index < 0 || index >= issue.sections.length) return;
  if (current !== index) {
    pinchZoom = 1;
    panX = 0;
    panY = 0;
  }
  current = index;
  var section = issue.sections[index];
  var list = el('section-list');
  if (list) {
    var navBtns = list.querySelectorAll('.section-nav');
    navBtns.forEach(function (b, i) {
      if (i === index) b.setAttribute('aria-current', 'true');else b.removeAttribute('aria-current');
    });
    var button = navBtns[index];
    if (button) {
      var l = list.getBoundingClientRect();
      var r = button.getBoundingClientRect();
      if (r.top < l.top) list.scrollTop -= l.top - r.top;else if (r.bottom > l.bottom) list.scrollTop += r.bottom - l.bottom;
    }
  }
  progress.style.width = (index + 1) / issue.sections.length * 100 + '%';
  el('headline').textContent = section.title;
  el('copy').textContent = section.text;
  el('copy').hidden = false;
  if (el('copy-editor-wrap')) el('copy-editor-wrap').hidden = true;
  if (el('admin-text-bar')) el('admin-text-bar').hidden = !(isAdmin() && adminEditMode && Boolean(section.id));
  el('copy').parentElement.scrollTop = 0;
  var pageInfo = section.page ? ' · ص ' + numbers.format(section.page) : '';
  el('position').textContent = 'صفحة ' + numbers.format(index + 1) + ' من ' + numbers.format(issue.sections.length) + pageInfo;
  el('prev').disabled = index === 0;
  el('next').disabled = index === issue.sections.length - 1;
  updateZoomButton(section);
  if (!arguments[1]) {
    try {
      saveUserProgress(index);
    } catch (_unused2) {}
  }
  scan.alt = 'صفحة من ' + el('publication').textContent + '، موضع ' + section.title;
  var targetImg = resolveImageUrl(section.image);
  if (scan.getAttribute('src') !== targetImg) {
    scan.hidden = true;
    if (mark) mark.hidden = true;
    mini.hidden = true;
    el('scanStatus').textContent = 'تحميل الصفحة…';
    scan.src = targetImg;
    if (scan.complete && scan.naturalWidth) scan.onload();
  } else {
    frame();
    pulse();
  }
}
function isAdmin() {
  return Boolean(adminPin) || Boolean(currentUser) && currentUserRole === 'admin';
}
function isUserApproved() {
  return isAdmin() || Boolean(currentUser) && currentUserApproved;
}
function adminHeaders() {
  var extra = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
  var h = _objectSpread({}, extra);
  if (adminPin) h['X-Admin-Pin'] = encodeURIComponent(adminPin);
  if (currentUser && currentUserPin) {
    h['X-User-Name'] = encodeURIComponent(currentUser);
    h['X-User-Pin'] = currentUserPin;
  }
  return h;
}
function updateAdminButton() {
  var btn = el('admin-toggle');
  if (!btn) return;
  var active = isAdmin();
  if (!active) adminEditMode = false;
  btn.hidden = !adminPin;
  btn.setAttribute('aria-pressed', String(active));
  btn.textContent = 'خروج الإدارة';
  if (el('admin-text-bar')) {
    var _issue$sections$curre;
    el('admin-text-bar').hidden = !(active && adminEditMode && issue && Boolean((_issue$sections$curre = issue.sections[current]) === null || _issue$sections$curre === void 0 ? void 0 : _issue$sections$curre.id));
  }
  if (el('admin-tools')) {
    el('admin-tools').hidden = !active;
  }
  if (el('admin-edit-btn')) {
    el('admin-edit-btn').hidden = !active;
    el('admin-edit-btn').setAttribute('aria-pressed', String(adminEditMode));
  }
  if ((!active || !adminEditMode) && el('copy-editor-wrap') && !el('copy-editor-wrap').hidden) {
    el('copy-editor-wrap').hidden = true;
    el('copy').hidden = false;
  }
}
function saveSectionText(_x) {
  return _saveSectionText.apply(this, arguments);
}
function _saveSectionText() {
  _saveSectionText = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee4(newText) {
    var sec, res, data, _t2;
    return _regenerator().w(function (_context4) {
      while (1) switch (_context4.p = _context4.n) {
        case 0:
          if (!(!issue || !isAdmin())) {
            _context4.n = 1;
            break;
          }
          return _context4.a(2, false);
        case 1:
          sec = issue.sections[current];
          if (!(!sec || !sec.id)) {
            _context4.n = 2;
            break;
          }
          return _context4.a(2, false);
        case 2:
          _context4.p = 2;
          _context4.n = 3;
          return fetch('/api/update-section', {
            method: 'POST',
            headers: adminHeaders({
              'Content-Type': 'application/json'
            }),
            body: JSON.stringify({
              id: sec.id,
              pub: currentPub,
              text: newText
            })
          });
        case 3:
          res = _context4.v;
          _context4.n = 4;
          return res.json().catch(function () {
            return {};
          });
        case 4:
          data = _context4.v;
          if (!(res.status === 401)) {
            _context4.n = 5;
            break;
          }
          adminPin = '';
          sessionStorage.removeItem('waraq_admin_pin');
          updateAdminButton();
          buildSectionList();
          alert('انتهت صلاحية رمز الإدارة أو أنه غير صحيح.');
          return _context4.a(2, false);
        case 5:
          if (!(!res.ok || !data.ok)) {
            _context4.n = 6;
            break;
          }
          throw Error(data.error || 'Update failed');
        case 6:
          sec.text = newText;
          el('copy').textContent = newText;
          return _context4.a(2, true);
        case 7:
          _context4.p = 7;
          _t2 = _context4.v;
          alert('تعذّر حفظ التعديل في قاعدة البيانات. حاول مجدداً.');
          return _context4.a(2, false);
      }
    }, _callee4, null, [[2, 7]]);
  }));
  return _saveSectionText.apply(this, arguments);
}
function deleteSection(_x2) {
  return _deleteSection.apply(this, arguments);
}
function _deleteSection() {
  _deleteSection = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee5(index) {
    var sec, res, data, _t3;
    return _regenerator().w(function (_context5) {
      while (1) switch (_context5.p = _context5.n) {
        case 0:
          if (!(!issue || !isAdmin())) {
            _context5.n = 1;
            break;
          }
          return _context5.a(2);
        case 1:
          sec = issue.sections[index];
          if (!(!sec || !sec.id)) {
            _context5.n = 2;
            break;
          }
          alert('تعذّر الحذف: هذا المقال محمّل من نسخة ثابتة دون قاعدة بيانات.');
          return _context5.a(2);
        case 2:
          if (confirm(`هل تريد حذف المقال "${sec.title}" وعنوانه نهائياً من القائمة وقاعدة البيانات؟`)) {
            _context5.n = 3;
            break;
          }
          return _context5.a(2);
        case 3:
          _context5.p = 3;
          _context5.n = 4;
          return fetch('/api/delete-section', {
            method: 'POST',
            headers: adminHeaders({
              'Content-Type': 'application/json'
            }),
            body: JSON.stringify({
              id: sec.id,
              pub: currentPub,
              issue: currentIssueNum
            })
          });
        case 4:
          res = _context5.v;
          _context5.n = 5;
          return res.json().catch(function () {
            return {};
          });
        case 5:
          data = _context5.v;
          if (!(res.status === 401)) {
            _context5.n = 6;
            break;
          }
          adminPin = '';
          sessionStorage.removeItem('waraq_admin_pin');
          updateAdminButton();
          buildSectionList();
          alert('انتهت صلاحية رمز الإدارة أو أنه غير صحيح.');
          return _context5.a(2);
        case 6:
          if (!(!res.ok || !data.ok)) {
            _context5.n = 7;
            break;
          }
          throw Error(data.error || 'Delete failed');
        case 7:
          issue.sections.splice(index, 1);
          buildSectionList();
          if (issue.sections.length === 0) {
            current = 0;
            el('headline').textContent = 'لا توجد مقالات في هذا العدد';
            el('copy').textContent = '';
            el('position').textContent = '';
            if (mark) mark.hidden = true;
            el('prev').disabled = true;
            el('next').disabled = true;
            progress.style.width = '0%';
          } else {
            render(Math.min(index, issue.sections.length - 1));
          }
          _context5.n = 9;
          break;
        case 8:
          _context5.p = 8;
          _t3 = _context5.v;
          alert('تعذّر حذف المقال من قاعدة البيانات. حاول مجدداً.');
        case 9:
          return _context5.a(2);
      }
    }, _callee5, null, [[3, 8]]);
  }));
  return _deleteSection.apply(this, arguments);
}
function buildSectionList() {
  var listEl = el('section-list');
  if (!listEl || !issue) return;
  listEl.replaceChildren();
  if (!webpSupported) {
    listEl.hidden = true;
    return;
  }
  listEl.hidden = false;
  var admin = isAdmin();
  issue.sections.forEach(function (s, i) {
    var row = document.createElement('div');
    row.className = 'section-item';
    var visited = getVisitedSet(currentPub, currentIssueNum);
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'section-nav thumb-card' + (visited.has(i) ? ' is-visited' : '');
    b.title = s.title || 'صفحة ' + numbers.format(s.page || i + 1);
    if (i === current) b.setAttribute('aria-current', 'true');
    b.onclick = function () {
      return jump(i);
    };
    var num = document.createElement('span');
    num.className = 'thumb-num';
    num.textContent = numbers.format(s.page || i + 1);
    if (webpSupported !== false) {
      var img = document.createElement('img');
      img.className = 'thumb-img';
      img.src = resolveImageUrl(s.image);
      img.alt = b.title;
      img.loading = 'lazy';
      img.decoding = 'async';
      b.append(img, num);
    } else {
      b.className += ' no-thumb';
      b.append(num);
    }
    row.append(b);
    if (admin && adminEditMode && s.id) {
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'section-del';
      del.textContent = '✕';
      del.title = 'حذف الصفحة نهائياً';
      del.setAttribute('aria-label', 'حذف ' + b.title);
      del.onclick = function (e) {
        e.stopPropagation();
        deleteSection(i);
      };
      row.append(del);
    }
    listEl.append(row);
  });
}
function loadIssueFile(_x3, _x4) {
  return _loadIssueFile.apply(this, arguments);
}
function _loadIssueFile() {
  _loadIssueFile = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee6(url, editionText) {
    var pub,
      issueNum,
      token,
      _i3,
      _arr3,
      _el,
      key,
      _i4,
      _arr4,
      _key,
      access,
      response,
      data,
      saved,
      startIdx,
      _args6 = arguments,
      _t4;
    return _regenerator().w(function (_context6) {
      while (1) switch (_context6.p = _context6.n) {
        case 0:
          pub = _args6.length > 2 && _args6[2] !== undefined ? _args6[2] : 'science';
          issueNum = _args6.length > 3 && _args6[3] !== undefined ? _args6[3] : 1;
          token = ++request;
          issue = null;
          currentPub = pub;
          currentIssueNum = issueNum;
          zoomedIn = false;
          wheelSum = 0;
          consumed = false;
          scan.hidden = true;
          scan.removeAttribute('src');
          for (_i3 = 0, _arr3 = ['edition', 'position', 'headline', 'copy', 'section-list']; _i3 < _arr3.length; _i3++) {
            key = _arr3[_i3];
            (_el = el(key)) === null || _el === void 0 || _el.replaceChildren();
          }
          for (_i4 = 0, _arr4 = ['prev', 'next', 'zoom']; _i4 < _arr4.length; _i4++) {
            _key = _arr4[_i4];
            el(_key).disabled = true;
          }
          el('scanStatus').innerHTML = '';
          if (isUserApproved()) {
            _context6.n = 1;
            break;
          }
          el('edition').textContent = editionText || '';
          showLockedState({
            unlocked: false,
            waiting: Boolean(currentUser),
            reason: currentUser ? 'حسابك («' + currentUser + '») بانتظار موافقة المدير لعرض المحتوى.' : 'المحتوى متاح للمستخدمين المعتمدين من المدير فقط. سجّل دخولك أولاً.'
          });
          return _context6.a(2);
        case 1:
          access = getItemAccess(pub, issueNum);
          if (access.unlocked) {
            _context6.n = 2;
            break;
          }
          el('edition').textContent = editionText || '';
          showLockedState(access);
          return _context6.a(2);
        case 2:
          el('scanStatus').textContent = 'تحميل العدد…';
          _context6.p = 3;
          _context6.n = 4;
          return fetch('/api/issue?pub=' + encodeURIComponent(pub) + '&issue=' + encodeURIComponent(issueNum), {
            headers: adminHeaders()
          }).catch(function () {
            return null;
          });
        case 4:
          response = _context6.v;
          if (!(response && response.status === 403)) {
            _context6.n = 5;
            break;
          }
          showLockedState({
            unlocked: false,
            waiting: true,
            reason: 'المحتوى متاح للمستخدمين المعتمدين من المدير فقط.'
          });
          return _context6.a(2);
        case 5:
          if (!(!response || !response.ok)) {
            _context6.n = 7;
            break;
          }
          _context6.n = 6;
          return fetch(url);
        case 6:
          response = _context6.v;
        case 7:
          if (response.ok) {
            _context6.n = 8;
            break;
          }
          throw Error();
        case 8:
          _context6.n = 9;
          return response.json();
        case 9:
          data = _context6.v;
          if (!(token !== request)) {
            _context6.n = 10;
            break;
          }
          return _context6.a(2);
        case 10:
          issue = data;
          el('edition').textContent = editionText || 'مختارات من العدد الأول · ' + data.date;
          buildSectionList();
          if (data.sections.length > 0) {
            saved = getSavedPage(pub, issueNum);
            startIdx = saved > 0 && saved < data.sections.length ? saved : 0;
            render(startIdx, true);
            recordPageVisit(startIdx);
          } else {
            el('headline').textContent = 'لا توجد مقالات في هذا العدد';
            el('scanStatus').textContent = '';
          }
          _context6.n = 12;
          break;
        case 11:
          _context6.p = 11;
          _t4 = _context6.v;
          if (token === request) {
            el('scanStatus').textContent = 'تعذّر تحميل العدد. أعد تحميل الصفحة للمحاولة مجددًا.';
          }
        case 12:
          return _context6.a(2);
      }
    }, _callee6, null, [[3, 11]]);
  }));
  return _loadIssueFile.apply(this, arguments);
}
function selectPublication() {
  return _selectPublication.apply(this, arguments);
}
function _selectPublication() {
  _selectPublication = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee7() {
    var mainEl, indexUrl, issueSelect, res, idx, list, pub, _iterator4, _step4, item, params, requested, initial, openByNum, id, _t5;
    return _regenerator().w(function (_context7) {
      while (1) switch (_context7.p = _context7.n) {
        case 0:
          mainEl = document.querySelector('main');
          indexUrl = mainEl.dataset.index;
          issueSelect = el('issue-select');
          if (!(indexUrl && issueSelect)) {
            _context7.n = 6;
            break;
          }
          _context7.p = 1;
          _context7.n = 2;
          return fetch(indexUrl);
        case 2:
          res = _context7.v;
          if (res.ok) {
            _context7.n = 3;
            break;
          }
          throw Error();
        case 3:
          _context7.n = 4;
          return res.json();
        case 4:
          idx = _context7.v;
          list = idx.issues || [];
          issueSelect.replaceChildren();
          pub = mainEl.dataset.publication || 'qafilah';
          _iterator4 = _createForOfIteratorHelper(list);
          try {
            for (_iterator4.s(); !(_step4 = _iterator4.n()).done;) {
              item = _step4.value;
              issueSelect.add(new Option(item.label || 'العدد ' + numbers.format(item.issue) + ' · ' + item.date, String(item.issue)));
            }
          } catch (err) {
            _iterator4.e(err);
          } finally {
            _iterator4.f();
          }
          issueSelect.hidden = false;
          params = new URLSearchParams(location.search);
          requested = Number(params.get('issue')) || 1;
          initial = list.find(function (x) {
            return x.issue === requested;
          }) || list[0];
          openByNum = function openByNum(num) {
            var item = list.find(function (x) {
              return x.issue === Number(num);
            }) || list[0];
            if (!item) return;
            issueSelect.value = String(item.issue);
            var nextParams = new URLSearchParams(location.search);
            nextParams.set('issue', String(item.issue));
            var q = nextParams.toString();
            history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
            loadIssueFile(item.file, item.label || 'العدد ' + numbers.format(item.issue) + ' · ' + item.date, pub, item.issue);
          };
          issueSelect.onchange = function (e) {
            return openByNum(e.target.value);
          };
          openByNum(initial.issue);
          return _context7.a(2);
        case 5:
          _context7.p = 5;
          _t5 = _context7.v;
          el('scanStatus').textContent = 'تعذّر تحميل فهرس الأعداد. أعد تحميل الصفحة للمحاولة مجددًا.';
          return _context7.a(2);
        case 6:
          id = mainEl.dataset.publication || 'science';
          loadIssueFile('archive/' + id + '.json', undefined, id, 1);
        case 7:
          return _context7.a(2);
      }
    }, _callee7, null, [[1, 5]]);
  }));
  return _selectPublication.apply(this, arguments);
}
scan.onload = function () {
  var _issue$sections$curre2;
  if (!issue) return;
  var expected = resolveImageUrl((_issue$sections$curre2 = issue.sections[current]) === null || _issue$sections$curre2 === void 0 ? void 0 : _issue$sections$curre2.image);
  if (expected && scan.getAttribute('src') !== expected) return;
  if (scan.naturalWidth && scan.naturalHeight) {
    document.documentElement.style.setProperty('--page-ratio', String(scan.naturalWidth / scan.naturalHeight));
  }
  if (miniImg.getAttribute('src') !== scan.src) miniImg.src = scan.src;
  mini.style.width = (scan.naturalWidth > scan.naturalHeight ? 120 : 68) + 'px';
  frame();
  scan.hidden = false;
  el('scanStatus').textContent = '';
  pulse();
};
mini.onclick = function (event) {
  if (!issue) return;
  var r = mini.getBoundingClientRect();
  var px = (event.clientX - r.left) / r.width;
  var py = (event.clientY - r.top) / r.height;
  var best = -1;
  var dist = Infinity;
  issue.sections.forEach(function (s, i) {
    if (s.image !== issue.sections[current].image) return;
    var b = s.highlight;
    var cx = b ? b[0] + b[2] / 2 : s.x;
    var cy = b ? b[1] + b[3] / 2 : s.y;
    var d = Math.pow(cx - px, 2) + Math.pow(cy - py, 2);
    if (d < dist) {
      dist = d;
      best = i;
    }
  });
  if (best >= 0 && best !== current) jump(best);
};
scan.onerror = function () {
  if (issue) el('scanStatus').textContent = 'تعذّر عرض الصورة. أعد تحميل الصفحة للمحاولة مجددًا.';
};
function jump(index) {
  render(index);
}
el('prev').onclick = function () {
  return jump(current - 1);
};
el('next').onclick = function () {
  return jump(current + 1);
};
var lensEl = document.createElement('div');
lensEl.id = 'magnifier-lens';
lensEl.className = 'magnifier-lens';
lensEl.hidden = true;
viewport.append(lensEl);
function updateMagnifier(clientX, clientY) {
  if (!lensActive || !scan.src || !scan.naturalWidth) {
    lensEl.hidden = true;
    return;
  }
  var imgRect = scan.getBoundingClientRect();
  var vpRect = viewport.getBoundingClientRect();
  if (clientX < imgRect.left || clientX > imgRect.right || clientY < imgRect.top || clientY > imgRect.bottom) {
    lensEl.hidden = true;
    return;
  }
  var relX = clientX - imgRect.left;
  var relY = clientY - imgRect.top;
  var halfW = LENS_W / 2;
  var halfH = LENS_H / 2;
  lensEl.hidden = false;
  lensEl.style.backgroundImage = `url("${scan.src}")`;
  lensEl.style.backgroundSize = `${imgRect.width * LENS_ZOOM}px ${imgRect.height * LENS_ZOOM}px`;
  lensEl.style.backgroundPosition = `${-(relX * LENS_ZOOM - halfW)}px ${-(relY * LENS_ZOOM - halfH)}px`;
  lensEl.style.left = `${clientX - vpRect.left - halfW}px`;
  lensEl.style.top = `${clientY - vpRect.top - halfH}px`;
}
viewport.addEventListener('mousemove', function (e) {
  if (lensActive) updateMagnifier(e.clientX, e.clientY);
});
viewport.addEventListener('mouseleave', function () {
  lensEl.hidden = true;
});
viewport.addEventListener('touchstart', function (e) {
  if (lensActive && e.touches[0]) {
    updateMagnifier(e.touches[0].clientX, e.touches[0].clientY);
  }
}, {
  passive: true
});
viewport.addEventListener('touchmove', function (e) {
  if (lensActive && e.touches[0]) {
    updateMagnifier(e.touches[0].clientX, e.touches[0].clientY);
  }
}, {
  passive: true
});
viewport.addEventListener('touchend', function () {
  lensEl.hidden = true;
});
el('zoom').onclick = function () {
  lensActive = !lensActive;
  if (!lensActive) lensEl.hidden = true;
  viewport.classList.toggle('lens-on', lensActive);
  updateZoomButton();
};
if (el('del-selection')) {
  el('del-selection').onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee() {
    var _issue$sections$curre3;
    var copyEl, sel, range, pre, startOffset, selectedText, fullText, newText;
    return _regenerator().w(function (_context) {
      while (1) switch (_context.n) {
        case 0:
          copyEl = el('copy');
          sel = window.getSelection();
          if (!(!sel || sel.rangeCount === 0 || sel.isCollapsed)) {
            _context.n = 1;
            break;
          }
          alert('ظلّل الجزء الذي تريد مسحه من نص المقال أولاً.');
          return _context.a(2);
        case 1:
          range = sel.getRangeAt(0);
          if (copyEl.contains(range.commonAncestorContainer)) {
            _context.n = 2;
            break;
          }
          alert('يرجى تظليل النص داخل المقال نفسه.');
          return _context.a(2);
        case 2:
          pre = document.createRange();
          pre.selectNodeContents(copyEl);
          pre.setEnd(range.startContainer, range.startOffset);
          startOffset = pre.toString().length;
          selectedText = range.toString();
          if (selectedText) {
            _context.n = 3;
            break;
          }
          return _context.a(2);
        case 3:
          fullText = ((_issue$sections$curre3 = issue.sections[current]) === null || _issue$sections$curre3 === void 0 ? void 0 : _issue$sections$curre3.text) || '';
          newText = (fullText.slice(0, startOffset) + fullText.slice(startOffset + selectedText.length)).replace(/\n{3,}/g, '\n\n').trim();
          if (confirm('هل تريد مسح الجزء المظلّل نهائياً من المقال وقاعدة البيانات؟')) {
            _context.n = 4;
            break;
          }
          return _context.a(2);
        case 4:
          sel.removeAllRanges();
          _context.n = 5;
          return saveSectionText(newText);
        case 5:
          return _context.a(2);
      }
    }, _callee);
  }));
}
if (el('edit-text-btn')) {
  el('edit-text-btn').onclick = function () {
    var sec = issue === null || issue === void 0 ? void 0 : issue.sections[current];
    if (!sec) return;
    el('copy-editor').value = sec.text;
    el('copy').hidden = true;
    el('copy-editor-wrap').hidden = false;
    el('copy-editor').focus();
  };
}
if (el('cancel-text-btn')) {
  el('cancel-text-btn').onclick = function () {
    el('copy-editor-wrap').hidden = true;
    el('copy').hidden = false;
  };
}
if (el('save-text-btn')) {
  el('save-text-btn').onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2() {
    var ok;
    return _regenerator().w(function (_context2) {
      while (1) switch (_context2.n) {
        case 0:
          _context2.n = 1;
          return saveSectionText(el('copy-editor').value);
        case 1:
          ok = _context2.v;
          if (ok) {
            el('copy-editor-wrap').hidden = true;
            el('copy').hidden = false;
          }
        case 2:
          return _context2.a(2);
      }
    }, _callee2);
  }));
}
if (el('admin-toggle')) {
  updateAdminButton();
  el('admin-toggle').onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3() {
    var pin, res, data, _t;
    return _regenerator().w(function (_context3) {
      while (1) switch (_context3.p = _context3.n) {
        case 0:
          if (!isAdmin()) {
            _context3.n = 1;
            break;
          }
          adminPin = '';
          sessionStorage.removeItem('waraq_admin_pin');
          updateAdminButton();
          buildSectionList();
          selectPublication();
          return _context3.a(2);
        case 1:
          pin = prompt('أدخل رمز الإدارة:');
          if (pin) {
            _context3.n = 2;
            break;
          }
          return _context3.a(2);
        case 2:
          _context3.p = 2;
          _context3.n = 3;
          return fetch('/api/auth', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              pin
            })
          });
        case 3:
          res = _context3.v;
          _context3.n = 4;
          return res.json().catch(function () {
            return {};
          });
        case 4:
          data = _context3.v;
          if (!(!res.ok || !data.ok)) {
            _context3.n = 5;
            break;
          }
          alert('رمز الإدارة غير صحيح.');
          return _context3.a(2);
        case 5:
          adminPin = pin;
          sessionStorage.setItem('waraq_admin_pin', pin);
          updateAdminButton();
          buildSectionList();
          selectPublication();
          _context3.n = 7;
          break;
        case 6:
          _context3.p = 6;
          _t = _context3.v;
          alert('تعذّر التحقق من رمز الإدارة. تأكد من الاتصال بالخادم.');
        case 7:
          return _context3.a(2);
      }
    }, _callee3, null, [[2, 6]]);
  }));
}
viewport.addEventListener('wheel', function (event) {
  if (!issue || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  var delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1);
  if (!delta) return;
  var now = performance.now();
  if (consumed && now - lastStep > 600 && Math.abs(delta) >= 8 || now - lastWheel > 160 || Math.sign(delta) !== Math.sign(wheelSum)) {
    consumed = false;
    wheelSum = 0;
  }
  lastWheel = now;
  wheelSum += delta;
  var next = current + Math.sign(delta);
  if (!consumed && (next < 0 || next >= issue.sections.length)) return;
  event.preventDefault();
  if (!consumed && Math.abs(wheelSum) >= 28) {
    consumed = true;
    lastStep = now;
    jump(next);
  }
}, {
  passive: false
});
viewport.addEventListener('touchstart', function (event) {
  if (!issue || !scan.complete || !scan.naturalWidth) return;
  if (event.touches.length === 2) {
    isPanning = false;
    var t0 = event.touches[0];
    var t1 = event.touches[1];
    pinchStartDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    pinchStartZoom = pinchZoom;
    var vpRect = viewport.getBoundingClientRect();
    pinchMidX = (t0.clientX + t1.clientX) / 2 - vpRect.left;
    pinchMidY = (t0.clientY + t1.clientY) / 2 - vpRect.top;
    if (pinchZoom === 1) {
      var w = viewport.clientWidth;
      var h = viewport.clientHeight;
      var fitScale = Math.min(w / scan.naturalWidth, h / scan.naturalHeight);
      panX = (w - scan.naturalWidth * fitScale) / 2;
      panY = (h - scan.naturalHeight * fitScale) / 2;
    }
    panBaseX = panX;
    panBaseY = panY;
    scan.style.transition = 'none';
  } else if (event.touches.length === 1 && pinchZoom > 1 && !lensActive) {
    isPanning = true;
    panStartX = event.touches[0].clientX;
    panStartY = event.touches[0].clientY;
    panBaseX = panX;
    panBaseY = panY;
    scan.style.transition = 'none';
  }
}, {
  passive: true
});
viewport.addEventListener('touchmove', function (event) {
  if (!issue || !scan.complete || !scan.naturalWidth) return;
  if (event.touches.length === 2 && pinchStartDist > 0) {
    event.preventDefault();
    var t0 = event.touches[0];
    var t1 = event.touches[1];
    var dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    var nextZoom = Math.min(4, Math.max(1, pinchStartZoom * (dist / pinchStartDist)));
    var ratio = nextZoom / pinchStartZoom;
    var vpRect = viewport.getBoundingClientRect();
    var midX = (t0.clientX + t1.clientX) / 2 - vpRect.left;
    var midY = (t0.clientY + t1.clientY) / 2 - vpRect.top;
    panX = midX - (pinchMidX - panBaseX) * ratio;
    panY = midY - (pinchMidY - panBaseY) * ratio;
    pinchZoom = nextZoom;
    frame();
  } else if (event.touches.length === 1 && isPanning && pinchZoom > 1 && !lensActive) {
    event.preventDefault();
    panX = panBaseX + (event.touches[0].clientX - panStartX);
    panY = panBaseY + (event.touches[0].clientY - panStartY);
    frame();
  }
}, {
  passive: false
});
viewport.addEventListener('touchend', function (event) {
  if (event.touches.length < 2) {
    pinchStartDist = 0;
  }
  if (event.touches.length === 0) {
    isPanning = false;
    scan.style.transition = '';
    if (pinchZoom <= 1.03) {
      pinchZoom = 1;
      panX = 0;
      panY = 0;
      frame();
    }
  }
}, {
  passive: true
});
document.addEventListener('keydown', function (event) {
  var _event$target;
  if (!issue || event.altKey || event.ctrlKey || event.metaKey) return;
  var tag = (_event$target = event.target) === null || _event$target === void 0 ? void 0 : _event$target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    jump(event.key === 'Home' ? 0 : issue.sections.length - 1);
    return;
  }
  var direction = {
    ArrowDown: 1,
    PageDown: 1,
    ArrowUp: -1,
    PageUp: -1
  }[event.key];
  if (direction && current + direction >= 0 && current + direction < issue.sections.length) {
    event.preventDefault();
    jump(current + direction);
  }
});
new ResizeObserver(frame).observe(viewport);
var TIMELINE = [{
  pub: 'qafilah',
  issue: 1,
  title: 'القافلة · المجلد ١ · العدد ١ (١٣٧٣هـ)',
  href: 'index.html?issue=1'
}, {
  pub: 'qafilah',
  issue: 2,
  title: 'القافلة · المجلد ١ · العدد ٢ (١٣٧٣هـ)',
  href: 'index.html?issue=2'
}, {
  pub: 'qafilah',
  issue: 3,
  title: 'القافلة · المجلد ١ · العدد ٣ (١٣٧٣هـ)',
  href: 'index.html?issue=3'
}, {
  pub: 'qafilah',
  issue: 4,
  title: 'القافلة · المجلد ١ · العدد ٥ (١٣٧٣هـ)',
  href: 'index.html?issue=4'
}, {
  pub: 'qafilah',
  issue: 5,
  title: 'القافلة · المجلد ١ · العدد ٦ (١٣٧٣هـ)',
  href: 'index.html?issue=5'
}, {
  pub: 'manhal',
  issue: 1,
  title: 'المنهل · المجلد ٢٦ · الجزء ١ (١٣٨٥هـ)',
  href: 'manhal.html'
}, {
  pub: 'darah',
  issue: 1,
  title: 'الدارة · السنة الأولى · العدد ١ (١٣٩٥هـ)',
  href: 'darah.html'
}, {
  pub: 'uloom',
  issue: 1,
  title: 'العلوم والتقنية · السنة الأولى · العدد ١ (١٤٠٨هـ)',
  href: 'uloom.html'
}, {
  pub: 'faisalsci',
  issue: 1,
  title: 'الفيصل العلمية · العدد ١ (١٤٢٤هـ)',
  href: 'faisalsci.html'
}];
function progressKey(pub, issueNum) {
  return pub + ':' + issueNum;
}
function getRecord(pub, issueNum) {
  var raw = userProgress[progressKey(pub, issueNum)];
  if (!raw) return {
    pageIndex: 0,
    visited: [],
    completed: false,
    completedAt: null
  };
  if (typeof raw === 'number') return {
    pageIndex: raw,
    visited: [raw],
    completed: false,
    completedAt: null
  };
  return {
    pageIndex: Number(raw.pageIndex) || 0,
    visited: Array.isArray(raw.visited) ? raw.visited : [],
    completed: Boolean(raw.completed),
    completedAt: raw.completedAt || null
  };
}
function getVisitedSet(pub, issueNum) {
  return new Set(getRecord(pub, issueNum).visited);
}
function getSavedPage(pub, issueNum) {
  if (!currentUser) return 0;
  return getRecord(pub, issueNum).pageIndex;
}
function nextDay9AM(isoStr) {
  if (!isoStr) return new Date(0);
  var d = new Date(isoStr);
  if (isNaN(d.getTime())) return new Date(0);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9, 0, 0, 0);
}
function getItemAccess(pub, issueNum) {
  if (isAdmin()) {
    return {
      unlocked: true,
      completed: getRecord(pub, issueNum).completed
    };
  }
  var idx = TIMELINE.findIndex(function (x) {
    return x.pub === pub && x.issue === issueNum;
  });
  if (idx <= 0) {
    return {
      unlocked: true,
      completed: getRecord(pub, issueNum).completed
    };
  }
  if (!currentUser) {
    return {
      unlocked: false,
      reason: 'سجّل اسم المستخدم أولاً لقراءة الأعداد بالتسلسل التاريخي.',
      nextItem: TIMELINE[0]
    };
  }
  for (var i = 0; i < idx; i++) {
    var prev = TIMELINE[i];
    var rec = getRecord(prev.pub, prev.issue);
    if (!rec.completed) {
      return {
        unlocked: false,
        reason: 'يجب إكمال قراءة «' + prev.title + '» أولاً.',
        nextItem: prev
      };
    }
  }
  var prevItem = TIMELINE[idx - 1];
  var prevRec = getRecord(prevItem.pub, prevItem.issue);
  var unlockAt = nextDay9AM(prevRec.completedAt);
  if (Date.now() < unlockAt.getTime()) {
    var timeStr = unlockAt.toLocaleDateString('ar-SA', {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });
    return {
      unlocked: false,
      waiting: true,
      unlockAt,
      reason: 'أكملت العدد السابق! يُفتح هذا العدد في اليوم التالي الساعة ٩:٠٠ صباحاً (' + timeStr + ').',
      nextItem: prevItem
    };
  }
  return {
    unlocked: true,
    completed: getRecord(pub, issueNum).completed
  };
}
function showLockedState(access) {
  var statusEl = el('scanStatus');
  if (!statusEl) return;
  statusEl.replaceChildren();
  var box = document.createElement('div');
  box.className = 'lock-card';
  if (!currentUser) {
    box.classList.add('login-card');
    var title = document.createElement('h3');
    title.className = 'lock-login-title';
    title.textContent = 'تسجيل الدخول';
    box.append(title);
    if (idleLoggedOut) {
      var note = document.createElement('p');
      note.className = 'lock-idle-note';
      note.textContent = 'تم تسجيل الخروج تلقائياً لعدم النشاط.';
      box.append(note);
    }
    var form = document.createElement('form');
    form.className = 'lock-login-form';
    form.innerHTML = `
      <input id="lock-user-input" type="text" maxlength="32" placeholder="اسم المستخدم…" autocomplete="username">
      <input id="lock-pin-input" type="password" inputmode="numeric" maxlength="4" placeholder="الرقم السري (٤ أرقام)" autocomplete="current-password">
      <button type="submit">دخول</button>
    `;
    var pinInput = form.querySelector('#lock-pin-input');
    pinInput.addEventListener('input', function (e) {
      e.target.value = normalizePinInput(e.target.value);
    });
    form.onsubmit = function (e) {
      e.preventDefault();
      var u = form.querySelector('#lock-user-input').value.trim();
      var p = pinInput.value.trim();
      loginUser(u, p);
    };
    var errDiv = document.createElement('div');
    errDiv.id = 'lock-login-error';
    errDiv.className = 'lock-login-error';
    errDiv.hidden = true;
    var chips = document.createElement('div');
    chips.id = 'lock-user-chips';
    chips.className = 'lock-user-chips';
    box.append(form, errDiv, chips);
    statusEl.append(box);
    renderLockUserChips();
    return;
  }
  var icon = document.createElement('div');
  icon.className = 'lock-icon';
  icon.textContent = access.waiting ? '⏳' : '🔒';
  var msg = document.createElement('p');
  msg.textContent = access.reason;
  box.append(icon, msg);
  if (access.nextItem) {
    var a = document.createElement('a');
    a.className = 'lock-btn';
    a.href = access.nextItem.href;
    a.textContent = 'الانتقال إلى: ' + access.nextItem.title;
    box.append(a);
  }
  statusEl.append(box);
}
function refreshAccessIndicators() {
  // Update top <nav> magazine links
  var pubMap = {
    'index.html': 'qafilah',
    'manhal.html': 'manhal',
    'darah.html': 'darah',
    'uloom.html': 'uloom',
    'faisalsci.html': 'faisalsci'
  };
  document.querySelectorAll('.sidebar-head nav a').forEach(function (a) {
    var href = a.getAttribute('href') || '';
    var pub = pubMap[href];
    if (!pub) return;
    if (!a.dataset.baseTitle) a.dataset.baseTitle = a.textContent.trim();
    var items = TIMELINE.filter(function (x) {
      return x.pub === pub;
    });
    var allDone = items.length > 0 && items.every(function (x) {
      return getRecord(x.pub, x.issue).completed;
    });
    var anyUnlocked = items.some(function (x) {
      return getItemAccess(x.pub, x.issue).unlocked;
    });
    a.classList.toggle('is-locked', !anyUnlocked);
    a.classList.toggle('is-completed', allDone);
    a.textContent = (allDone ? '✓ ' : !anyUnlocked ? '🔒 ' : '') + a.dataset.baseTitle;
  });

  // Update #issue-select options if present
  var sel = el('issue-select');
  if (sel) {
    var _iterator = _createForOfIteratorHelper(sel.options),
      _step;
    try {
      for (_iterator.s(); !(_step = _iterator.n()).done;) {
        var opt = _step.value;
        if (!opt.dataset.baseLabel) opt.dataset.baseLabel = opt.textContent;
        var num = Number(opt.value);
        var acc = getItemAccess(currentPub, num);
        var prefix = acc.completed ? '✓ ' : acc.waiting ? '⏳ ' : !acc.unlocked ? '🔒 ' : '';
        opt.textContent = prefix + opt.dataset.baseLabel;
      }
    } catch (err) {
      _iterator.e(err);
    } finally {
      _iterator.f();
    }
  }
}
function loadLocalProgress(username) {
  if (!username) return {};
  try {
    return JSON.parse(localStorage.getItem('waraq_progress_' + username) || '{}');
  } catch (_unused4) {
    return {};
  }
}
function saveLocalProgress(username, map) {
  if (!username) return;
  try {
    localStorage.setItem('waraq_progress_' + username, JSON.stringify(map));
  } catch (_unused5) {}
}
function updateUserBarUI() {
  var btn = el('user-btn');
  var note = el('user-progress-note');
  var logoutBtn = el('user-logout-btn');
  if (btn) {
    btn.textContent = currentUser ? '👤 ' + currentUser : '👤 تسجيل مستخدم';
    btn.classList.toggle('is-logged-in', Boolean(currentUser));
  }
  if (logoutBtn) logoutBtn.hidden = !currentUser;
  if (note) {
    if (!currentUser) {
      note.textContent = 'سجّل دخولك أولاً';
    } else if (!isUserApproved()) {
      note.textContent = '⏳ بانتظار موافقة المدير';
    } else if (issue && issue.sections.length) {
      var rec = getRecord(currentPub, currentIssueNum);
      note.textContent = rec.completed ? '✓ مقروء بالكامل' : 'مقروء ' + numbers.format(rec.visited.length) + ' / ' + numbers.format(issue.sections.length);
    } else {
      note.textContent = 'التسلسل التاريخي مفعّل';
    }
  }
  refreshAccessIndicators();
}
function syncProgressToServer(pub, issueNum, rec, immediate) {
  if (!currentUser || !currentUserPin) return;
  var send = function send() {
    fetch('/api/progress', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-pin': currentUserPin
      },
      body: JSON.stringify({
        username: currentUser,
        pin: currentUserPin,
        pub,
        issue: issueNum,
        pageIndex: rec.pageIndex,
        visitedPages: rec.visited,
        isCompleted: rec.completed,
        completedAt: rec.completedAt
      })
    }).catch(function () {});
  };
  clearTimeout(saveProgressTimer);
  if (immediate) send();else saveProgressTimer = setTimeout(send, 350);
}
function recordPageVisit(index) {
  if (!currentUser || !issue || !issue.sections.length) return false;
  var key = progressKey(currentPub, currentIssueNum);
  var rec = getRecord(currentPub, currentIssueNum);
  var set = new Set(rec.visited);
  set.add(index);
  rec.visited = Array.from(set).sort(function (a, b) {
    return a - b;
  });
  rec.pageIndex = index;
  var list = el('section-list');
  var thumb = list === null || list === void 0 ? void 0 : list.querySelectorAll('.section-nav')[index];
  if (thumb) thumb.classList.add('is-visited');
  var justCompleted = false;
  if (!rec.completed && rec.visited.length >= issue.sections.length) {
    rec.completed = true;
    rec.completedAt = rec.completedAt || new Date().toISOString();
    justCompleted = true;
  }
  userProgress[key] = rec;
  saveLocalProgress(currentUser, userProgress);
  updateUserBarUI();
  syncProgressToServer(currentPub, currentIssueNum, rec, justCompleted);
  if (justCompleted) {
    el('scanStatus').textContent = '✓ أتممت قراءة هذا العدد! يُفتح العدد التالي غداً الساعة ٩:٠٠ صباحاً.';
  }
  return justCompleted;
}
function saveUserProgress(index) {
  recordPageVisit(index);
}
function applyProgressRows(_x5) {
  return _applyProgressRows.apply(this, arguments);
}
function _applyProgressRows() {
  _applyProgressRows = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee8(rows) {
    var _iterator5, _step5, r, visited;
    return _regenerator().w(function (_context8) {
      while (1) switch (_context8.n) {
        case 0:
          _iterator5 = _createForOfIteratorHelper(rows || []);
          try {
            for (_iterator5.s(); !(_step5 = _iterator5.n()).done;) {
              r = _step5.value;
              visited = [];
              try {
                visited = JSON.parse(r.visited_pages || '[]');
              } catch (_unused0) {}
              userProgress[progressKey(r.pub, r.issue_num)] = {
                pageIndex: Number(r.page_index) || 0,
                visited: Array.isArray(visited) ? visited : [],
                completed: Boolean(r.is_completed),
                completedAt: r.completed_at || null
              };
            }
          } catch (err) {
            _iterator5.e(err);
          } finally {
            _iterator5.f();
          }
          if (currentUser) saveLocalProgress(currentUser, userProgress);
        case 1:
          return _context8.a(2);
      }
    }, _callee8);
  }));
  return _applyProgressRows.apply(this, arguments);
}
function normalizePinInput(val) {
  return String(val || '').replace(/[٠-٩]/g, function (d) {
    return String(d.charCodeAt(0) - 0x0660);
  }).replace(/\D/g, '').slice(0, 4);
}
function showUserError(msg) {
  for (var _i = 0, _arr = ['user-error', 'lock-login-error']; _i < _arr.length; _i++) {
    var id = _arr[_i];
    var errEl = el(id);
    if (!errEl) continue;
    errEl.textContent = msg || '';
    errEl.hidden = !msg;
  }
}
function resetIdleTimer() {
  lastActivityAt = Date.now();
  clearTimeout(idleTimer);
  if (!currentUser) return;
  idleTimer = setTimeout(function () {
    if (currentUser) logoutUser(true);
  }, IDLE_TIMEOUT_MS);
}
for (var _i2 = 0, _arr2 = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'touchmove', 'scroll', 'wheel', 'pointerdown']; _i2 < _arr2.length; _i2++) {
  var evt = _arr2[_i2];
  window.addEventListener(evt, resetIdleTimer, {
    passive: true
  });
}
document.addEventListener('visibilitychange', function () {
  if (!document.hidden && currentUser && Date.now() - lastActivityAt >= IDLE_TIMEOUT_MS) {
    logoutUser(true);
  }
});
window.addEventListener('focus', function () {
  if (currentUser && Date.now() - lastActivityAt >= IDLE_TIMEOUT_MS) {
    logoutUser(true);
  }
});
function loginUser(_x6, _x7) {
  return _loginUser.apply(this, arguments);
}
function _loginUser() {
  _loginUser = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee9(username, pin) {
    var clean, cleanPin, res, data, canonical, panel, _t6;
    return _regenerator().w(function (_context9) {
      while (1) switch (_context9.p = _context9.n) {
        case 0:
          clean = String(username || '').trim().slice(0, 32);
          cleanPin = normalizePinInput(pin);
          if (clean) {
            _context9.n = 1;
            break;
          }
          showUserError('الرجاء إدخال اسم المستخدم');
          return _context9.a(2);
        case 1:
          if (/^\d{4}$/.test(cleanPin)) {
            _context9.n = 2;
            break;
          }
          showUserError('الرجاء إدخال رقم سري من ٤ أرقام فقط');
          return _context9.a(2);
        case 2:
          showUserError('');
          _context9.p = 3;
          _context9.n = 4;
          return fetch('/api/login', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              username: clean,
              pin: cleanPin
            })
          });
        case 4:
          res = _context9.v;
          _context9.n = 5;
          return res.json().catch(function () {
            return {};
          });
        case 5:
          data = _context9.v;
          if (!(!res.ok || !data.ok)) {
            _context9.n = 6;
            break;
          }
          showUserError(data.error || 'تعذر تسجيل الدخول');
          return _context9.a(2);
        case 6:
          canonical = data.username || clean;
          currentUser = canonical;
          currentUserPin = cleanPin;
          currentUserRole = data.role === 'admin' ? 'admin' : 'user';
          currentUserApproved = Boolean(data.approved || currentUserRole === 'admin');
          idleLoggedOut = false;
          localStorage.setItem('waraq_user', canonical);
          localStorage.setItem('waraq_user_pin', cleanPin);
          localStorage.setItem('waraq_user_role', currentUserRole);
          localStorage.setItem('waraq_user_approved', currentUserApproved ? '1' : '0');
          userProgress = loadLocalProgress(canonical);
          _context9.n = 7;
          return applyProgressRows(data.progress);
        case 7:
          if (!allUsers.includes(canonical)) allUsers.unshift(canonical);
          renderUserChips();
          resetIdleTimer();
          _context9.n = 9;
          break;
        case 8:
          _context9.p = 8;
          _t6 = _context9.v;
          showUserError('تعذر الاتصال بالخادم');
          return _context9.a(2);
        case 9:
          if (el('user-name-input')) el('user-name-input').value = '';
          if (el('user-pin-input')) el('user-pin-input').value = '';
          updateUserBarUI();
          updateAdminButton();
          buildSectionList();
          panel = el('user-panel');
          if (panel) panel.hidden = true;
          selectPublication();
          ensureApprovalPolling();
        case 10:
          return _context9.a(2);
      }
    }, _callee9, null, [[3, 8]]);
  }));
  return _loginUser.apply(this, arguments);
}
function logoutUser() {
  var fromIdle = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : false;
  idleLoggedOut = Boolean(fromIdle);
  clearTimeout(idleTimer);
  currentUser = '';
  currentUserPin = '';
  currentUserRole = 'user';
  currentUserApproved = false;
  userProgress = {};
  localStorage.removeItem('waraq_user');
  localStorage.removeItem('waraq_user_pin');
  localStorage.removeItem('waraq_user_role');
  localStorage.removeItem('waraq_user_approved');
  showUserError('');
  updateUserBarUI();
  updateAdminButton();
  buildSectionList();
  var panel = el('user-panel');
  if (panel) panel.hidden = true;
  selectPublication();
  ensureApprovalPolling();
}
function renderLockUserChips() {
  var chips = el('lock-user-chips');
  if (!chips) return;
  chips.replaceChildren();
  var _iterator2 = _createForOfIteratorHelper(allUsers),
    _step2;
  try {
    var _loop = function _loop() {
      var u = _step2.value;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'user-chip';
      b.textContent = u;
      b.onclick = function () {
        var nameInput = el('lock-user-input');
        var pinInput = el('lock-pin-input');
        if (nameInput) nameInput.value = u;
        if (pinInput) {
          pinInput.value = '';
          pinInput.focus();
        }
        showUserError('');
      };
      chips.append(b);
    };
    for (_iterator2.s(); !(_step2 = _iterator2.n()).done;) {
      _loop();
    }
  } catch (err) {
    _iterator2.e(err);
  } finally {
    _iterator2.f();
  }
}
function renderUserChips() {
  renderLockUserChips();
  var chips = el('user-chips');
  if (!chips) return;
  chips.replaceChildren();
  var _iterator3 = _createForOfIteratorHelper(allUsers),
    _step3;
  try {
    var _loop2 = function _loop2() {
      var u = _step3.value;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'user-chip' + (u === currentUser ? ' active' : '');
      b.textContent = u;
      b.onclick = function () {
        var nameInput = el('user-name-input');
        var pinInput = el('user-pin-input');
        if (nameInput) nameInput.value = u;
        if (pinInput) {
          pinInput.value = '';
          pinInput.focus();
        }
        showUserError('');
      };
      chips.append(b);
    };
    for (_iterator3.s(); !(_step3 = _iterator3.n()).done;) {
      _loop2();
    }
  } catch (err) {
    _iterator3.e(err);
  } finally {
    _iterator3.f();
  }
}
function changeAdminPin() {
  return _changeAdminPin.apply(this, arguments);
}
function _changeAdminPin() {
  _changeAdminPin = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee0() {
    var newPin, cleanNew, confirmPin, res, data, _t7;
    return _regenerator().w(function (_context0) {
      while (1) switch (_context0.p = _context0.n) {
        case 0:
          if (isAdmin()) {
            _context0.n = 1;
            break;
          }
          return _context0.a(2);
        case 1:
          newPin = prompt('أدخل رمز الإدارة الجديد (٤ خانات على الأقل):');
          if (newPin) {
            _context0.n = 2;
            break;
          }
          return _context0.a(2);
        case 2:
          cleanNew = newPin.trim();
          if (!(cleanNew.length < 4)) {
            _context0.n = 3;
            break;
          }
          alert('يجب أن يكون رمز الإدارة الجديد ٤ خانات على الأقل.');
          return _context0.a(2);
        case 3:
          confirmPin = prompt('أعد إدخال رمز الإدارة الجديد للتأكيد:');
          if (!(confirmPin === null)) {
            _context0.n = 4;
            break;
          }
          return _context0.a(2);
        case 4:
          if (!(confirmPin.trim() !== cleanNew)) {
            _context0.n = 5;
            break;
          }
          alert('الرمزان غير متطابقين.');
          return _context0.a(2);
        case 5:
          _context0.p = 5;
          _context0.n = 6;
          return fetch('/api/admin/change-pin', {
            method: 'POST',
            headers: adminHeaders({
              'Content-Type': 'application/json'
            }),
            body: JSON.stringify({
              currentPin: adminPin,
              newPin: cleanNew
            })
          });
        case 6:
          res = _context0.v;
          _context0.n = 7;
          return res.json().catch(function () {
            return {};
          });
        case 7:
          data = _context0.v;
          if (!(!res.ok || !data.ok)) {
            _context0.n = 8;
            break;
          }
          alert(data.error || 'تعذر تغيير رمز الإدارة.');
          return _context0.a(2);
        case 8:
          adminPin = cleanNew;
          sessionStorage.setItem('waraq_admin_pin', cleanNew);
          alert('تم تغيير رمز الإدارة بنجاح.');
          _context0.n = 10;
          break;
        case 9:
          _context0.p = 9;
          _t7 = _context0.v;
          alert('تعذر الاتصال بالخادم.');
        case 10:
          return _context0.a(2);
      }
    }, _callee0, null, [[5, 9]]);
  }));
  return _changeAdminPin.apply(this, arguments);
}
function openAdminUsersProgress() {
  return _openAdminUsersProgress.apply(this, arguments);
}
function _openAdminUsersProgress() {
  _openAdminUsersProgress = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee12() {
    var modal, bodyEl, res, data, byUser, _iterator6, _step6, u, _iterator7, _step7, p, PUB_LABELS, pubOrder, pubTotals, _iterator8, _step8, item, _iterator9, _step9, _loop3, _t8, _t9;
    return _regenerator().w(function (_context13) {
      while (1) switch (_context13.p = _context13.n) {
        case 0:
          if (isAdmin()) {
            _context13.n = 1;
            break;
          }
          return _context13.a(2);
        case 1:
          modal = el('admin-progress-modal');
          if (!modal) {
            modal = document.createElement('div');
            modal.id = 'admin-progress-modal';
            modal.className = 'admin-modal-backdrop';
            modal.innerHTML = `
      <div class="admin-modal" role="dialog" aria-modal="true" aria-label="تقدم المستخدمين">
        <div class="admin-modal-head">
          <strong>تقدم المستخدمين</strong>
          <button type="button" id="admin-modal-close" class="admin-modal-close">✕</button>
        </div>
        <div id="admin-modal-body" class="admin-modal-body">جاري التحميل…</div>
      </div>
    `;
            document.body.append(modal);
            el('admin-modal-close').onclick = function () {
              modal.hidden = true;
            };
            modal.onclick = function (e) {
              if (e.target === modal) modal.hidden = true;
            };
          }
          modal.hidden = false;
          bodyEl = el('admin-modal-body');
          bodyEl.textContent = 'جاري التحميل…';
          _context13.p = 2;
          _context13.n = 3;
          return fetch('/api/admin/users-progress', {
            headers: adminHeaders()
          });
        case 3:
          res = _context13.v;
          _context13.n = 4;
          return res.json().catch(function () {
            return {};
          });
        case 4:
          data = _context13.v;
          if (!(res.status === 401)) {
            _context13.n = 5;
            break;
          }
          modal.hidden = true;
          adminPin = '';
          sessionStorage.removeItem('waraq_admin_pin');
          updateAdminButton();
          alert('انتهت صلاحية رمز الإدارة.');
          return _context13.a(2);
        case 5:
          if (!(!res.ok || !data.ok)) {
            _context13.n = 6;
            break;
          }
          bodyEl.textContent = data.error || 'تعذر جلب البيانات.';
          return _context13.a(2);
        case 6:
          byUser = new Map();
          _iterator6 = _createForOfIteratorHelper(data.users || []);
          try {
            for (_iterator6.s(); !(_step6 = _iterator6.n()).done;) {
              u = _step6.value;
              byUser.set(u.username, _objectSpread(_objectSpread({}, u), {}, {
                items: []
              }));
            }
          } catch (err) {
            _iterator6.e(err);
          } finally {
            _iterator6.f();
          }
          _iterator7 = _createForOfIteratorHelper(data.progress || []);
          try {
            for (_iterator7.s(); !(_step7 = _iterator7.n()).done;) {
              p = _step7.value;
              if (!byUser.has(p.username)) {
                byUser.set(p.username, {
                  username: p.username,
                  role: 'user',
                  items: []
                });
              }
              byUser.get(p.username).items.push(p);
            }
          } catch (err) {
            _iterator7.e(err);
          } finally {
            _iterator7.f();
          }
          if (!(byUser.size === 0)) {
            _context13.n = 7;
            break;
          }
          bodyEl.textContent = 'لا يوجد مستخدمون مسجلون بعد.';
          return _context13.a(2);
        case 7:
          PUB_LABELS = {
            qafilah: 'القافلة',
            manhal: 'المنهل',
            darah: 'الدارة',
            uloom: 'العلوم والتقنية',
            faisalsci: 'الفيصل العلمية'
          };
          pubOrder = [];
          pubTotals = {};
          _iterator8 = _createForOfIteratorHelper(TIMELINE);
          try {
            for (_iterator8.s(); !(_step8 = _iterator8.n()).done;) {
              item = _step8.value;
              if (!pubTotals[item.pub]) {
                pubOrder.push(item.pub);
                pubTotals[item.pub] = 0;
              }
              pubTotals[item.pub] += 1;
            }
          } catch (err) {
            _iterator8.e(err);
          } finally {
            _iterator8.f();
          }
          bodyEl.replaceChildren();
          _iterator9 = _createForOfIteratorHelper(byUser.values());
          _context13.p = 8;
          _loop3 = /*#__PURE__*/_regenerator().m(function _loop3() {
            var u, completedCount, completedByPub, _iterator0, _step0, it, card, head, userInfo, nameSpan, roleBadge, roleClass, statSpan, actions, approveBtn, nextApproved, roleBtn, nextRole, delBtn, list, _i5, _pubOrder, _pub, total, read, pct, tile, pubName, pubCount, bar, barFill;
            return _regenerator().w(function (_context12) {
              while (1) switch (_context12.n) {
                case 0:
                  u = _step9.value;
                  completedCount = u.items.filter(function (x) {
                    return x.is_completed;
                  }).length;
                  completedByPub = {};
                  _iterator0 = _createForOfIteratorHelper(u.items);
                  try {
                    for (_iterator0.s(); !(_step0 = _iterator0.n()).done;) {
                      it = _step0.value;
                      if (it.is_completed) {
                        completedByPub[it.pub] = (completedByPub[it.pub] || 0) + 1;
                      }
                    }
                  } catch (err) {
                    _iterator0.e(err);
                  } finally {
                    _iterator0.f();
                  }
                  card = document.createElement('div');
                  card.className = 'admin-user-card';
                  head = document.createElement('div');
                  head.className = 'admin-user-head';
                  userInfo = document.createElement('div');
                  userInfo.className = 'admin-user-identity';
                  nameSpan = document.createElement('strong');
                  nameSpan.textContent = u.username;
                  roleBadge = document.createElement('span');
                  roleClass = u.role === 'admin' ? 'is-admin' : u.approved ? 'is-approved' : 'is-pending';
                  roleBadge.className = `admin-role-badge ${roleClass}`;
                  roleBadge.textContent = u.role === 'admin' ? 'مدير' : u.approved ? 'معتمد' : 'بانتظار الموافقة';
                  userInfo.append(nameSpan, roleBadge);
                  statSpan = document.createElement('span');
                  statSpan.className = 'admin-total-stat';
                  statSpan.textContent = `${completedCount} / ${TIMELINE.length} مكتمل`;
                  head.append(userInfo, statSpan);
                  card.append(head);
                  actions = document.createElement('div');
                  actions.className = 'admin-user-actions';
                  if (u.role !== 'admin') {
                    approveBtn = document.createElement('button');
                    approveBtn.type = 'button';
                    approveBtn.className = 'admin-action-btn';
                    nextApproved = !u.approved;
                    approveBtn.textContent = u.approved ? '⛔ إلغاء الموافقة' : '✅ موافقة';
                    approveBtn.onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee1() {
                      var r, d;
                      return _regenerator().w(function (_context1) {
                        while (1) switch (_context1.n) {
                          case 0:
                            _context1.n = 1;
                            return fetch('/api/admin/approve-user', {
                              method: 'POST',
                              headers: adminHeaders({
                                'Content-Type': 'application/json'
                              }),
                              body: JSON.stringify({
                                username: u.username,
                                approved: nextApproved
                              })
                            });
                          case 1:
                            r = _context1.v;
                            _context1.n = 2;
                            return r.json().catch(function () {
                              return {};
                            });
                          case 2:
                            d = _context1.v;
                            if (!(!r.ok || !d.ok)) {
                              _context1.n = 3;
                              break;
                            }
                            alert(d.error || 'تعذر تحديث حالة الموافقة.');
                            return _context1.a(2);
                          case 3:
                            if (u.username === currentUser) {
                              currentUserApproved = nextApproved;
                              localStorage.setItem('waraq_user_approved', nextApproved ? '1' : '0');
                              updateUserBarUI();
                              selectPublication();
                            }
                            openAdminUsersProgress();
                          case 4:
                            return _context1.a(2);
                        }
                      }, _callee1);
                    }));
                    actions.append(approveBtn);
                  }
                  roleBtn = document.createElement('button');
                  roleBtn.type = 'button';
                  roleBtn.className = 'admin-action-btn';
                  nextRole = u.role === 'admin' ? 'user' : 'admin';
                  roleBtn.textContent = u.role === 'admin' ? '👤 جعله مستخدم عادي' : '⭐ ترقية لمدير';
                  roleBtn.onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee10() {
                    var r, d;
                    return _regenerator().w(function (_context10) {
                      while (1) switch (_context10.n) {
                        case 0:
                          _context10.n = 1;
                          return fetch('/api/admin/user-role', {
                            method: 'POST',
                            headers: adminHeaders({
                              'Content-Type': 'application/json'
                            }),
                            body: JSON.stringify({
                              username: u.username,
                              role: nextRole
                            })
                          });
                        case 1:
                          r = _context10.v;
                          _context10.n = 2;
                          return r.json().catch(function () {
                            return {};
                          });
                        case 2:
                          d = _context10.v;
                          if (!(!r.ok || !d.ok)) {
                            _context10.n = 3;
                            break;
                          }
                          alert(d.error || 'تعذر تغيير الصلاحية.');
                          return _context10.a(2);
                        case 3:
                          if (u.username === currentUser) {
                            currentUserRole = nextRole;
                            localStorage.setItem('waraq_user_role', nextRole);
                            updateAdminButton();
                            buildSectionList();
                          }
                          openAdminUsersProgress();
                        case 4:
                          return _context10.a(2);
                      }
                    }, _callee10);
                  }));
                  delBtn = document.createElement('button');
                  delBtn.type = 'button';
                  delBtn.className = 'admin-action-btn danger';
                  delBtn.textContent = '🗑️ حذف';
                  delBtn.onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee11() {
                    var r, d;
                    return _regenerator().w(function (_context11) {
                      while (1) switch (_context11.n) {
                        case 0:
                          if (confirm(`هل تريد حذف المستخدم "${u.username}" وجميع بيانات تقدمه نهائياً؟`)) {
                            _context11.n = 1;
                            break;
                          }
                          return _context11.a(2);
                        case 1:
                          _context11.n = 2;
                          return fetch('/api/admin/delete-user', {
                            method: 'POST',
                            headers: adminHeaders({
                              'Content-Type': 'application/json'
                            }),
                            body: JSON.stringify({
                              username: u.username
                            })
                          });
                        case 2:
                          r = _context11.v;
                          _context11.n = 3;
                          return r.json().catch(function () {
                            return {};
                          });
                        case 3:
                          d = _context11.v;
                          if (!(!r.ok || !d.ok)) {
                            _context11.n = 4;
                            break;
                          }
                          alert(d.error || 'تعذر حذف المستخدم.');
                          return _context11.a(2);
                        case 4:
                          allUsers = allUsers.filter(function (name) {
                            return name !== u.username;
                          });
                          renderUserChips();
                          if (u.username === currentUser) {
                            logoutUser();
                          }
                          openAdminUsersProgress();
                        case 5:
                          return _context11.a(2);
                      }
                    }, _callee11);
                  }));
                  actions.append(roleBtn, delBtn);
                  card.append(actions);
                  list = document.createElement('div');
                  list.className = 'admin-pub-grid';
                  for (_i5 = 0, _pubOrder = pubOrder; _i5 < _pubOrder.length; _i5++) {
                    _pub = _pubOrder[_i5];
                    total = pubTotals[_pub] || 0;
                    read = Math.min(total, completedByPub[_pub] || 0);
                    pct = total ? Math.round(read / total * 100) : 0;
                    tile = document.createElement('div');
                    tile.className = 'admin-pub-tile' + (total > 0 && read >= total ? ' done' : read > 0 ? ' partial' : '');
                    pubName = document.createElement('span');
                    pubName.className = 'admin-pub-name';
                    pubName.textContent = PUB_LABELS[_pub] || _pub;
                    pubCount = document.createElement('span');
                    pubCount.className = 'admin-pub-count';
                    pubCount.textContent = `${read} / ${total}`;
                    bar = document.createElement('span');
                    bar.className = 'admin-pub-bar';
                    barFill = document.createElement('span');
                    barFill.className = 'admin-pub-bar-fill';
                    barFill.style.width = `${pct}%`;
                    bar.append(barFill);
                    tile.append(pubName, pubCount, bar);
                    list.append(tile);
                  }
                  card.append(list);
                  bodyEl.append(card);
                case 1:
                  return _context12.a(2);
              }
            }, _loop3);
          });
          _iterator9.s();
        case 9:
          if ((_step9 = _iterator9.n()).done) {
            _context13.n = 11;
            break;
          }
          return _context13.d(_regeneratorValues(_loop3()), 10);
        case 10:
          _context13.n = 9;
          break;
        case 11:
          _context13.n = 13;
          break;
        case 12:
          _context13.p = 12;
          _t8 = _context13.v;
          _iterator9.e(_t8);
        case 13:
          _context13.p = 13;
          _iterator9.f();
          return _context13.f(13);
        case 14:
          _context13.n = 16;
          break;
        case 15:
          _context13.p = 15;
          _t9 = _context13.v;
          bodyEl.textContent = 'تعذر الاتصال بالخادم.';
        case 16:
          return _context13.a(2);
      }
    }, _callee12, null, [[8, 12, 13, 14], [2, 15]]);
  }));
  return _openAdminUsersProgress.apply(this, arguments);
}
function initUserBar() {
  return _initUserBar.apply(this, arguments);
}
function _initUserBar() {
  _initUserBar = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee13() {
    var head, bar, adminTools, toolActions, editBtn, res, data, _t0;
    return _regenerator().w(function (_context14) {
      while (1) switch (_context14.p = _context14.n) {
        case 0:
          head = document.querySelector('.sidebar-head');
          if (!(!head || el('user-bar'))) {
            _context14.n = 1;
            break;
          }
          return _context14.a(2);
        case 1:
          bar = document.createElement('div');
          bar.id = 'user-bar';
          bar.className = 'user-bar';
          bar.innerHTML = `
    <div class="user-bar-row">
      <button type="button" id="user-btn" class="user-btn"></button>
      <span id="user-progress-note" class="user-note"></span>
    </div>
    <div id="user-panel" class="user-panel" hidden>
      <form id="user-form" class="user-form">
        <input id="user-name-input" type="text" maxlength="32" placeholder="الاسم…" autocomplete="username">
        <input id="user-pin-input" class="user-pin-input" type="password" inputmode="numeric" maxlength="4" placeholder="٤ أرقام" autocomplete="current-password">
        <button type="submit">دخول</button>
        <button type="button" id="user-logout-btn" class="user-logout" hidden>خروج</button>
      </form>
      <div id="user-error" class="user-error" hidden></div>
      <div id="user-chips" class="user-chips"></div>
    </div>
  `;
          head.append(bar);
          adminTools = document.createElement('div');
          adminTools.id = 'admin-tools';
          adminTools.className = 'admin-tools';
          adminTools.hidden = !isAdmin();
          adminTools.innerHTML = `
    <button type="button" id="admin-users-btn" class="admin-tool-btn icon-only" title="المستخدمون وتقدمهم" aria-label="المستخدمون وتقدمهم">👥</button>
    <button type="button" id="admin-pin-btn" class="admin-tool-btn icon-only" title="تغيير رمز الإدارة" aria-label="تغيير رمز الإدارة">🔑</button>
  `;
          head.append(adminTools);
          el('admin-users-btn').onclick = openAdminUsersProgress;
          el('admin-pin-btn').onclick = changeAdminPin;
          toolActions = document.querySelector('.tool-actions');
          if (toolActions && !el('admin-edit-btn')) {
            editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.id = 'admin-edit-btn';
            editBtn.className = 'admin-btn';
            editBtn.textContent = '✏️';
            editBtn.title = 'تعديل وحذف الصفحات';
            editBtn.setAttribute('aria-label', 'تعديل وحذف الصفحات');
            editBtn.setAttribute('aria-pressed', String(adminEditMode));
            editBtn.hidden = !isAdmin();
            editBtn.onclick = function () {
              adminEditMode = !adminEditMode;
              updateAdminButton();
              buildSectionList();
            };
            toolActions.prepend(editBtn);
          }
          el('user-btn').onclick = function () {
            var panel = el('user-panel');
            panel.hidden = !panel.hidden;
            showUserError('');
            if (!panel.hidden) el('user-name-input').focus();
          };
          el('user-pin-input').addEventListener('input', function (e) {
            e.target.value = normalizePinInput(e.target.value);
          });
          el('user-form').onsubmit = function (e) {
            e.preventDefault();
            var val = el('user-name-input').value.trim();
            var pin = el('user-pin-input').value.trim();
            loginUser(val, pin);
          };
          el('user-logout-btn').onclick = logoutUser;
          if (currentUser) {
            userProgress = loadLocalProgress(currentUser);
            resetIdleTimer();
          }
          updateUserBarUI();
          _context14.p = 2;
          _context14.n = 3;
          return fetch('/api/users?_t=' + Date.now());
        case 3:
          res = _context14.v;
          _context14.n = 4;
          return res.json().catch(function () {
            return {};
          });
        case 4:
          data = _context14.v;
          if (res.ok && Array.isArray(data.users)) {
            allUsers = data.users;
            renderUserChips();
          }
          _context14.n = 6;
          break;
        case 5:
          _context14.p = 5;
          _t0 = _context14.v;
        case 6:
          _context14.n = 7;
          return refreshUserApprovalAndProgress(true);
        case 7:
          return _context14.a(2);
      }
    }, _callee13, null, [[2, 5]]);
  }));
  return _initUserBar.apply(this, arguments);
}
var approvalPollTimer = null;
function refreshUserApprovalAndProgress(_x8) {
  return _refreshUserApprovalAndProgress.apply(this, arguments);
}
function _refreshUserApprovalAndProgress() {
  _refreshUserApprovalAndProgress = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee14(forceReloadContent) {
    var wasApproved, res, data, _t1;
    return _regenerator().w(function (_context15) {
      while (1) switch (_context15.p = _context15.n) {
        case 0:
          if (!(!currentUser || !currentUserPin)) {
            _context15.n = 1;
            break;
          }
          return _context15.a(2);
        case 1:
          _context15.p = 1;
          wasApproved = isUserApproved();
          _context15.n = 2;
          return fetch('/api/progress?user=' + encodeURIComponent(currentUser) + '&_t=' + Date.now(), {
            headers: {
              'x-user-pin': currentUserPin
            }
          });
        case 2:
          res = _context15.v;
          _context15.n = 3;
          return res.json().catch(function () {
            return {};
          });
        case 3:
          data = _context15.v;
          if (!(res.ok && data.ok)) {
            _context15.n = 5;
            break;
          }
          currentUserRole = data.role === 'admin' ? 'admin' : 'user';
          currentUserApproved = Boolean(data.approved || currentUserRole === 'admin');
          localStorage.setItem('waraq_user_role', currentUserRole);
          localStorage.setItem('waraq_user_approved', currentUserApproved ? '1' : '0');
          _context15.n = 4;
          return applyProgressRows(data.progress);
        case 4:
          updateUserBarUI();
          updateAdminButton();
          buildSectionList();
          if (forceReloadContent || !wasApproved && isUserApproved()) {
            selectPublication();
          }
          if (isUserApproved() && approvalPollTimer) {
            clearInterval(approvalPollTimer);
            approvalPollTimer = null;
          }
          _context15.n = 6;
          break;
        case 5:
          if (res.status === 401) {
            logoutUser();
          }
        case 6:
          _context15.n = 8;
          break;
        case 7:
          _context15.p = 7;
          _t1 = _context15.v;
        case 8:
          return _context15.a(2);
      }
    }, _callee14, null, [[1, 7]]);
  }));
  return _refreshUserApprovalAndProgress.apply(this, arguments);
}
function ensureApprovalPolling() {
  if (approvalPollTimer) return;
  if (!currentUser || !currentUserPin || isUserApproved()) return;
  approvalPollTimer = setInterval(function () {
    if (!currentUser || !currentUserPin || isUserApproved()) {
      clearInterval(approvalPollTimer);
      approvalPollTimer = null;
      return;
    }
    refreshUserApprovalAndProgress(false);
  }, 5000);
}
document.addEventListener('visibilitychange', function () {
  if (!document.hidden && currentUser && currentUserPin && !isUserApproved()) {
    refreshUserApprovalAndProgress(false);
  }
});
window.addEventListener('focus', function () {
  if (currentUser && currentUserPin && !isUserApproved()) {
    refreshUserApprovalAndProgress(false);
  }
});
initUserBar().then(function () {
  ensureApprovalPolling();
});
selectPublication();
if (new URLSearchParams(location.search).get('admin') === '1' && !isAdmin()) {
  setTimeout(function () {
    var pin = prompt('أدخل رمز الإدارة:');
    if (!pin) return;
    fetch('/api/auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        pin
      })
    }).then(function (r) {
      return r.json().then(function (d) {
        return {
          ok: r.ok && d.ok
        };
      });
    }).then(function (_ref4) {
      var ok = _ref4.ok;
      if (!ok) {
        alert('رمز الإدارة غير صحيح.');
        return;
      }
      adminPin = pin;
      sessionStorage.setItem('waraq_admin_pin', pin);
      updateAdminButton();
      buildSectionList();
      selectPublication();
    }).catch(function () {});
  }, 300);
}
