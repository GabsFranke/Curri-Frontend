// public/scene-host.js: the script inside the hidden scene frame (lib/scenes/sceneHost.ts makes the
// frame). It runs a Worker that draws the 3D pictures of a template's scene.js, and relays the
// requests of the parent page to it and its answers back. The frame is sandboxed without
// allow-same-origin and its CSP allows no connections, so the scene, which is user-written code,
// can reach nothing but the three.js runtime files.

// The Worker's code. It is a classic worker: a module worker does not start in a sandboxed frame,
// and import() works in a classic one. It handles one request at a time, in order.
function workerMain() {
  var THREE = null;
  var drawSpots = null;
  var turn = Promise.resolve();

  async function draw(request) {
    THREE = THREE || (await import(request.runtimeBase + "three.module.js"));
    drawSpots = drawSpots || (await import(request.runtimeBase + "runner.js")).drawSpots;
    var sceneUrl = URL.createObjectURL(new Blob([request.sceneJs], { type: "text/javascript" }));
    var spots;
    try {
      spots = (await import(sceneUrl)).default;
    } finally {
      URL.revokeObjectURL(sceneUrl);
    }
    var drawn = await drawSpots({
      THREE: THREE,
      spots: spots,
      variables: request.variables,
      scale: request.scale,
      newCanvas: function (width, height) {
        return new OffscreenCanvas(width, height);
      },
      encode: async function (canvas, format) {
        var blob = await canvas.convertToBlob(
          format === "jpeg" ? { type: "image/jpeg", quality: 0.9 } : { type: "image/png" }
        );
        return new FileReaderSync().readAsDataURL(blob);
      },
    });
    var pictures = {};
    Object.keys(drawn.images).forEach(function (name) {
      pictures[name] = { as: drawn.spots[name].as, url: drawn.images[name] };
    });
    return pictures;
  }

  self.onmessage = function (event) {
    var request = event.data;
    turn = turn.then(function () {
      return draw(request).then(
        function (pictures) {
          self.postMessage({ id: request.id, ok: true, pictures: pictures });
        },
        function (error) {
          self.postMessage({ id: request.id, ok: false, error: String((error && error.message) || error) });
        }
      );
    });
  };
}

var worker = null;
// The ids sent to the worker and not answered yet, so a worker that dies answers them all.
var pending = new Set();

function answer(message) {
  window.parent.postMessage(message, "*");
}

function startWorker() {
  var source = "(" + workerMain.toString() + ")()";
  var url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  // The URL stays: revoking it while the worker's script is still being fetched can stop it from starting.
  var started = new Worker(url);
  started.onmessage = function (event) {
    pending.delete(event.data && event.data.id);
    answer(event.data);
  };
  started.onerror = function (event) {
    var error = (event && event.message) || "The scene worker failed";
    pending.forEach(function (id) {
      answer({ id: id, ok: false, error: error });
    });
    pending.clear();
    worker = null;
  };
  return started;
}

window.addEventListener("message", function (event) {
  if (event.source !== window.parent) return;
  var request = event.data;
  if (!request || typeof request.id !== "number") return;
  try {
    if (!worker) worker = startWorker();
    pending.add(request.id);
    worker.postMessage(request);
  } catch (error) {
    pending.delete(request.id);
    answer({ id: request.id, ok: false, error: String((error && error.message) || error) });
  }
});

// The parent sends its first request once it hears this: a message sent before the listener exists is lost.
answer({ ready: true });
