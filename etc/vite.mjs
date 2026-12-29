/*
**  CLIio -- Command-Line Interface I/O
**  Copyright (c) 2020-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**
**  Permission is hereby granted, free of charge, to any person obtaining
**  a copy of this software and associated documentation files (the
**  "Software"), to deal in the Software without restriction, including
**  without limitation the rights to use, copy, modify, merge, publish,
**  distribute, sublicense, and/or sell copies of the Software, and to
**  permit persons to whom the Software is furnished to do so, subject to
**  the following conditions:
**
**  The above copyright notice and this permission notice shall be included
**  in all copies or substantial portions of the Software.
**
**  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
**  EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
**  MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
**  IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
**  CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
**  TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
**  SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/

import { builtinModules } from "node:module"
import { defineConfig }   from "vite"
import pkg                from "../package.json" with { type: "json" }

/*  Rolldown always assumes Node's "default is module.exports" interop for sources of "type: module"
    packages, but for ESM-only dependencies require() returns a namespace with a "default" export,
    so drop the "Node mode" flag to let the interop helper honor "__esModule" instead  */
const pluginInterop = {
    name: "cjs-interop",
    renderChunk (code, _chunk, options) {
        if (options.format !== "cjs")
            return null
        const result = code.replace(/(= __toESM\(\w+), 1\)/g, "$1)")
        if (result === code)
            this.error("no __toESM() calls found to adjust")
        return { code: result, map: null }
    }
}

export default defineConfig({
    plugins: [ pluginInterop ],
    build: {
        target:      "node22",
        outDir:      "dst",
        emptyOutDir: true,
        minify:      false,
        lib: {
            entry:    "src/cli-io.js",
            formats:  [ "es", "cjs" ],
            fileName: (format) => format === "es" ? "cli-io.js" : "cli-io.cjs"
        },
        rolldownOptions: {
            external: [ /^node:/, ...builtinModules, ...Object.keys(pkg.dependencies) ],

            /*  let require("cli-io") directly return the API class  */
            output: { exports: "default" }
        }
    }
})

