const fs = require("fs/promises");
const path = require("path");

const IMAGE_PROTOCOL = "xuwu-image";

const CONTENT_TYPES = new Map([
  [".bmp", "image/bmp"],
  [".gif", "image/gif"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".png", "image/png"],
  [".tif", "image/tiff"],
  [".tiff", "image/tiff"],
  [".webp", "image/webp"]
]);

function registerImageProtocolScheme(protocol) {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: IMAGE_PROTOCOL,
      privileges: {
        bypassCSP: false,
        corsEnabled: false,
        secure: true,
        standard: true,
        stream: true,
        supportFetchAPI: false
      }
    }
  ]);
}

function getContentType(filePath) {
  return CONTENT_TYPES.get(path.extname(filePath).toLowerCase()) || "application/octet-stream";
}

function registerImageProtocol(protocol) {
  protocol.handle(IMAGE_PROTOCOL, async (request) => {
    const url = new URL(request.url);
    const filePath = url.searchParams.get("path");

    if (!filePath) {
      return new Response("Missing image path.", { status: 400 });
    }

    const bytes = await fs.readFile(filePath);
    return new Response(bytes, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": getContentType(filePath)
      }
    });
  });
}

module.exports = {
  IMAGE_PROTOCOL,
  registerImageProtocol,
  registerImageProtocolScheme
};
