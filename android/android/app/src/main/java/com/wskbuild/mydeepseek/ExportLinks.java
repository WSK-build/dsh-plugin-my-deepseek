package com.wskbuild.mydeepseek;

import java.io.IOException;
import java.net.URI;
import java.net.URISyntaxException;

/**
 * 官方历史导出链接的校验与命名。
 *
 * 导出地址来自华为云 OBS，是带签名与过期时间的直链，指向一个 ZIP 归档。
 * 这里只做两件事：确认地址确实是 DeepSeek 的导出存储，并给下载结果一个安全的文件名。
 */
final class ExportLinks {
    /** 单个归档的上限；官方导出通常几十 KB 到几十 MB。 */
    static final long MAX_BYTES = 256L * 1024 * 1024;

    private static final String DEFAULT_FILENAME = "deepseek-import.zip";

    private ExportLinks() {}

    /**
     * 只接受 https 且域名属于 DeepSeek 的存储：
     * 导出桶在华为云（myhuaweicloud.com），另外放行 deepseek.com 自身。
     */
    static boolean isAllowed(String rawUrl) {
        try {
            URI uri = new URI(rawUrl);
            if (!"https".equalsIgnoreCase(uri.getScheme())) {
                return false;
            }
            String host = uri.getHost();
            if (host == null || host.isEmpty()) {
                return false;
            }
            host = host.toLowerCase(java.util.Locale.ROOT);
            if (host.endsWith(".deepseek.com") || host.equals("deepseek.com")) {
                return true;
            }
            return host.startsWith("deepseek-") && host.endsWith(".myhuaweicloud.com");
        } catch (URISyntaxException error) {
            return false;
        }
    }

    /** 优先用 Content-Disposition 给出的名字，其次用地址最后一段，最后兜底。 */
    static String filename(String rawUrl, okhttp3.Response response) {
        String fromHeader = filenameFromDisposition(response.header("Content-Disposition"));
        String name = fromHeader != null ? fromHeader : filenameFromUrl(rawUrl);
        name = sanitize(name);
        if (name.isEmpty()) {
            name = DEFAULT_FILENAME;
        }
        return name.toLowerCase(java.util.Locale.ROOT).endsWith(".zip") ? name : name + ".zip";
    }

    private static String filenameFromDisposition(String header) {
        if (header == null) {
            return null;
        }
        String marker = "filename=";
        int at = header.toLowerCase(java.util.Locale.ROOT).indexOf(marker);
        if (at < 0) {
            return null;
        }
        String value = header.substring(at + marker.length()).trim();
        if (value.startsWith("\"")) {
            int end = value.indexOf('"', 1);
            return end > 0 ? value.substring(1, end) : value.substring(1);
        }
        int semicolon = value.indexOf(';');
        return semicolon > 0 ? value.substring(0, semicolon).trim() : value;
    }

    private static String filenameFromUrl(String rawUrl) {
        try {
            String path = new URI(rawUrl).getPath();
            if (path == null) {
                return null;
            }
            int slash = path.lastIndexOf('/');
            return slash >= 0 && slash + 1 < path.length() ? path.substring(slash + 1) : null;
        } catch (URISyntaxException error) {
            return null;
        }
    }

    /** 路径分隔符与不可见字符一律替换，避免写到缓存目录之外。 */
    private static String sanitize(String name) {
        if (name == null) {
            return "";
        }
        return name.replaceAll("[\\\\\\\\/:*?\"<>|\\p{Cntrl}]", "_").replace("..", "_").trim();
    }
}
