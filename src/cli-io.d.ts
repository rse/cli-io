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

/*  the API class  */
export default class CLIio {
    /*  create API instance  */
    constructor(options?: {
        encoding?:            string,
        logLevel?:            "none" | "error" | "warning" | "info" | "debug",
        logTime?:             boolean,
        logPrefix?:           string
    })

    /*  read input from stdin, HTTP URL or file
        (as a Buffer for encoding null or "buffer")  */
    input(
        url:                  string,
        options?: {
            encoding?:        string | null,
            agent?:           string
        }
    ): Promise<any>

    /*  write output to stdout, HTTP/WebDAV URL or file  */
    output(
        url:                  string,
        data:                 any,
        options?: {
            dump?:            boolean,
            format?:          "json" | "yaml",
            trailingNewline?: boolean,
            noColor?:         boolean,
            encoding?:        string,
            mode?:            number,
            flag?:            string
        }
    ): Promise<void>

    /*  write log message to stderr  */
    log(
        level:                "none" | "error" | "warning" | "info" | "debug",
        message:              string
    ): Promise<void>
}

