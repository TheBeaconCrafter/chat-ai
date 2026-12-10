package de.gwdg.chatai.data

import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * A minimal Word document from Markdown — the Android twin of `agent/docx.ts` (`markdownToDocx`):
 * `#`-headings, paragraphs, `-`/`*` and `1.` lists, `**bold**`, `*italic*` and `` `code` ``.
 * Written as plain OOXML parts, so no library is needed.
 */
object Docx {
    fun fromMarkdown(markdown: String, title: String? = null): ByteArray {
        val body = StringBuilder()
        val paragraph = StringBuilder()
        fun flush() {
            if (paragraph.isNotBlank()) body.append(para(null, paragraph.toString().trim()))
            paragraph.clear()
        }
        var inFence = false
        for (raw in markdown.replace("\r\n", "\n").lines()) {
            val line = raw.trimEnd()
            if (line.trimStart().startsWith("```")) { flush(); inFence = !inFence; continue }
            if (inFence) { body.append(para("Code", line, literal = true)); continue }
            val heading = Regex("^(#{1,6})\\s+(.*)$").find(line)
            val bullet = Regex("^\\s*[-*+]\\s+(.*)$").find(line)
            val numbered = Regex("^\\s*(\\d+)[.)]\\s+(.*)$").find(line)
            when {
                line.isBlank() -> flush()
                heading != null -> { flush(); body.append(para("Heading${heading.groupValues[1].length.coerceAtMost(3)}", heading.groupValues[2])) }
                bullet != null -> { flush(); body.append(para("ListParagraph", "• " + bullet.groupValues[1])) }
                numbered != null -> { flush(); body.append(para("ListParagraph", "${numbered.groupValues[1]}. " + numbered.groupValues[2])) }
                else -> { if (paragraph.isNotEmpty()) paragraph.append(' '); paragraph.append(line.trim()) }
            }
        }
        flush()
        val document = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>$body<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>"""
        val out = ByteArrayOutputStream()
        ZipOutputStream(out).use { zip ->
            fun put(name: String, text: String) { zip.putNextEntry(ZipEntry(name)); zip.write(text.toByteArray()); zip.closeEntry() }
            put("[Content_Types].xml", CONTENT_TYPES)
            put("_rels/.rels", RELS)
            put("word/_rels/document.xml.rels", DOC_RELS)
            put("word/document.xml", document)
            put("word/styles.xml", STYLES)
            put("docProps/core.xml", core(title))
        }
        return out.toByteArray()
    }

    private fun esc(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

    private fun run(text: String, bold: Boolean = false, italic: Boolean = false, code: Boolean = false): String {
        if (text.isEmpty()) return ""
        val props = buildString {
            if (bold) append("<w:b/>")
            if (italic) append("<w:i/>")
            if (code) append("<w:rFonts w:ascii=\"Consolas\" w:hAnsi=\"Consolas\"/>")
        }
        return "<w:r>${if (props.isNotEmpty()) "<w:rPr>$props</w:rPr>" else ""}<w:t xml:space=\"preserve\">${esc(text)}</w:t></w:r>"
    }

    /** Inline `**bold**`, `*italic*`/`_italic_` and `` `code` ``. */
    internal fun runs(text: String): String {
        val out = StringBuilder()
        val pattern = Regex("\\*\\*(.+?)\\*\\*|`([^`]+)`|\\*(.+?)\\*|(?<![\\w])_(.+?)_(?![\\w])")
        var last = 0
        for (m in pattern.findAll(text)) {
            out.append(run(text.substring(last, m.range.first)))
            when {
                m.groups[1] != null -> out.append(run(m.groupValues[1], bold = true))
                m.groups[2] != null -> out.append(run(m.groupValues[2], code = true))
                m.groups[3] != null -> out.append(run(m.groupValues[3], italic = true))
                else -> out.append(run(m.groupValues[4], italic = true))
            }
            last = m.range.last + 1
        }
        out.append(run(text.substring(last)))
        return out.toString()
    }

    private fun para(style: String?, text: String, literal: Boolean = false): String {
        val pPr = style?.let { "<w:pPr><w:pStyle w:val=\"$it\"/></w:pPr>" }.orEmpty()
        return "<w:p>$pPr${if (literal) run(text, code = true) else runs(text)}</w:p>"
    }

    private fun core(title: String?) = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title.orEmpty())}</dc:title><dc:creator>Chat AI</dc:creator></cp:coreProperties>"""

    private const val CONTENT_TYPES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>"""

    private const val RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>"""

    private const val DOC_RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>"""

    private const val STYLES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="30"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="200" w:after="60"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="60"/><w:ind w:left="360"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="20"/></w:rPr></w:style></w:styles>"""
}
