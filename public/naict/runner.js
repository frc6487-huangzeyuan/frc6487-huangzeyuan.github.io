importScripts('./skulpt.min.js', './skulpt-stdlib.js');
onmessage = async ({ data: { source, tests } }) => {
  let log = '';
  try {
    Sk.configure({
      __future__: Sk.python3,
      execLimit: 2500,
      output: (s) => {
        if (log.length < 1500) log += s;
      },
      read: (n) => Sk.builtinFiles.files[n],
    });
    await Sk.misceval.asyncToPromise(() =>
      Sk.importMainWithBody('<stdin>', false, source + '\n' + tests, false),
    );
    postMessage({ ok: true, log });
  } catch (e) {
    postMessage({ ok: false, log: log + e.toString() });
  }
};
