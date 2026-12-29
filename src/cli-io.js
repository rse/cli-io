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

/*  built-in requirements  */
import path        from "node:path"
import fs          from "node:fs"
import nodeURL     from "node:url"

/*  external requirements  */
import * as jsYAML from "js-yaml"
import stripAnsi   from "strip-ansi"
import got         from "got"
import * as webdav from "webdav"
import * as chalk  from "chalk"
import dayjs       from "dayjs"

/*  internal requirements  */
import * as my     from "../package.json"

/*  share a single error listener between all pending writes of a stream  */
const pendingWrites = new WeakMap()
const onError       = () => {}

/*  write data to a standard stream and report errors via the promise only  */
const writeStream = (stream, data, encoding) => new Promise((resolve, reject) => {
    stream.write(data, encoding, (err) => {
        /*  the "error" event is emitted after this callback only  */
        setImmediate(() => {
            const remaining = pendingWrites.get(stream) - 1
            pendingWrites.set(stream, remaining)
            if (remaining === 0)
                stream.off("error", onError)
            if (err) reject(err)
            else     resolve()
        })
    })
    const pending = pendingWrites.get(stream) ?? 0
    if (pending === 0)
        stream.on("error", onError)
    pendingWrites.set(stream, pending + 1)
})

/*  determine filesystem path from a "file:" URL or a plain path  */
const toFilePath = (url) => url.startsWith("file:///") ?
    nodeURL.fileURLToPath(url) :
    url.replace(/^file:(?:\/\/)?/, "")

/*  the API class  */
export default class CLIio {
    /*  create API instance  */
    constructor (options = {}) {
        /*  determine program name  */
        let program = path.basename(process.argv[1] ?? process.execPath)
        program = program.replace(/\.[a-zA-Z]+$/, "")

        /*  provide option defaults  */
        this.options = {
            encoding:  "utf8",
            logLevel:  "info",
            logTime:   true,
            logPrefix: program,
            ...options
        }

        /*  define log levels  */
        this.logLevels = {
            none:    { level: 0 },
            error:   { level: 1, tag: "ERROR",   color: "red" },
            warning: { level: 2, tag: "WARNING", color: "yellow" },
            info:    { level: 3, tag: "INFO" },
            debug:   { level: 4, tag: "DEBUG",   color: "blue" }
        }
    }

    /*  reading CLI input  */
    async input (url, options = {}) {
        /*  provide option defaults  */
        options = {
            encoding: this.options.encoding,
            agent:    `${my.name}/${my.version}`,
            ...options
        }

        /*  read input data  */
        let data
        if (url === "-" || url === "stdin:") {
            /*  read data from stdin  */
            const chunks = []
            for await (const chunk of process.stdin)
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
            data = Buffer.concat(chunks)
        }
        else if (/^https?:\/\/.+/.test(url)) {
            /*  read data from URL with HTTP  */
            data = Buffer.from(await got(url, {
                headers: { "User-Agent": options.agent }
            }).buffer())
        }
        else {
            /*  read data from file  */
            data = await fs.promises.readFile(toFilePath(url))
        }

        /*  decode data, unless raw data is requested  */
        const raw = options.encoding === null || options.encoding === "buffer"
        return raw ? data : data.toString(options.encoding)
    }

    /*  write CLI output  */
    async output (url, data, options = {}) {
        /*  provide option defaults  */
        options = {
            dump:            false,
            format:          "json",
            trailingNewline: false,
            noColor:         false,
            encoding:        this.options.encoding,
            mode:            0o666,
            flag:            "w",
            ...options
        }

        /*  optionally dump object  */
        if (options.dump) {
            if (options.format === "json")
                data = JSON.stringify(data, null, "    ")
            else if (options.format === "yaml")
                data = jsYAML.dump(data)
            else
                throw new Error(`invalid output format "${options.format}"`)
        }

        /*  optionally ensure a trailing newline (textual data only)  */
        if (options.trailingNewline && typeof data === "string" && !stripAnsi(data).endsWith("\n"))
            data += "\n"

        /*  optionally remove all colors (textual data only)  */
        if (!options.dump && options.noColor && typeof data === "string")
            data = stripAnsi(data)

        /*  write output data  */
        if (url === "-" || url === "stdout:") {
            /*  write output data to stdout  */
            await writeStream(process.stdout, data, options.encoding)
        }
        else if (/^https?:\/\/.+/.test(url)) {
            /*  write data to URL with HTTP/WebDAV  */
            const clientOptions = {}
            const urlParsed = new URL(url)
            if (urlParsed.username || urlParsed.password) {
                clientOptions.username = decodeURIComponent(urlParsed.username)
                clientOptions.password = decodeURIComponent(urlParsed.password)
            }
            const baseurl = urlParsed.origin
            const pathname = decodeURIComponent(urlParsed.pathname)
            const client = webdav.createClient(baseurl, clientOptions)
            const content = typeof data === "string" ? Buffer.from(data, options.encoding) : data
            await client.putFileContents(pathname, content, { overwrite: true })
        }
        else {
            /*  write output data to file  */
            await fs.promises.writeFile(toFilePath(url), data, {
                encoding: options.encoding,
                mode:     options.mode,
                flag:     options.flag
            })
        }
    }

    /*  write CLI log message  */
    async log (level, msg) {
        /*  check target level  */
        const levelThis = this.logLevels[level]
        if (levelThis === undefined)
            throw new Error(`invalid log level "${level}"`)

        /*  check maximum level  */
        const levelMax = this.logLevels[this.options.logLevel]
        if (levelMax === undefined)
            throw new Error(`invalid maximum log level "${this.options.logLevel}"`)
        if (levelThis.level > levelMax.level)
            return

        /*  prefix the message with current level tag  */
        let tag = levelThis.tag ?? ""
        if (levelThis.color && process.stderr.isTTY)
            tag = chalk.chalkStderr[levelThis.color](tag)
        if (tag !== "")
            msg = `${tag}: ${msg}`

        /*  prefix the message with current timestamp  */
        if (this.options.logTime) {
            const time = dayjs().format("YYYY-MM-DD HH:mm:ss.SSS")
            msg = `[${time}] ${msg}`
        }

        /*  prefix the message with program name  */
        if (this.options.logPrefix !== "")
            msg = `${this.options.logPrefix}: ${msg}`

        /*  ensure a trailing newline  */
        if (!stripAnsi(msg).endsWith("\n"))
            msg += "\n"

        /*  optionally remove all colors for redirected stderr  */
        if (!process.stderr.isTTY)
            msg = stripAnsi(msg)

        /*  write log information  */
        await writeStream(process.stderr, msg, "utf8").catch(() => {
            /*  intentionally ignore write errors, as there is
                no reasonable way to deal with them  */
        })
    }
}

