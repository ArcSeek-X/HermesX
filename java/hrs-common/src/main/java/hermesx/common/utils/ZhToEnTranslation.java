/**
 * @file ZhToEnTranslation.java
 * @description 中文转英文驼峰的基础能力：优先百度翻译，异常时回退本地拼音。
 * 本类只产出英文驼峰（如 organizationProfile），不感知下划线、前缀或业务编码规则；
 * 这些由调用方按自身契约处理。
 * @author Lensgcx (GaoCangxiong)
 */
package hermesx.common.utils;

import com.github.promeg.pinyinhelper.Pinyin;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Locale;
import java.util.regex.Pattern;

/** 中文转英文驼峰：在线翻译优先，本地拼音兜底；无状态，可安全复用。 */
public final class ZhToEnTranslation {
    /** 百度翻译接口地址；源语言自动识别，目标语言固定英文。 */
    private static final String BAIDU_URL = "https://fanyi-api.baidu.com/api/trans/vip/translate";
    /** 非汉字字符（含标点、空白）统一作为单词分隔。 */
    private static final Pattern NON_WORD = Pattern.compile("[^A-Za-z0-9]+");
    /** 翻译配置：appId 与 secret 为空时直接走拼音兜底。 */
    public record Config(String appId, String secret) {
        /** 是否具备在线翻译条件。 */
        public boolean isOnlineReady() {
            return appId != null && !appId.isBlank() && secret != null && !secret.isBlank();
        }
    }

    /** 默认 HTTP 客户端：连接与读取均设 5 秒超时，避免拖垮调用方。 */
    private final HttpClient httpClient;
    /** 百度鉴权配置，允许为空以走兜底路径。 */
    private final Config config;

    /** 使用默认 HTTP 客户端创建实例。 */
    public ZhToEnTranslation(Config config) {
        this(config, HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build());
    }

    /** 允许注入 HTTP 客户端，便于测试替换。 */
    public ZhToEnTranslation(Config config, HttpClient httpClient) {
        this.config = config == null ? new Config(null, null) : config;
        this.httpClient = httpClient;
    }

    /**
     * 把中文名转成英文驼峰。
     * 优先调百度翻译；网络、鉴权、解析或返回异常时，回退到 TinyPinyin 拼音。
     *
     * @param chineseName 待转换的中文名
     * @return 英文驼峰，如 organizationProfile；输入为空时返回空串
     */
    public String translationZhToEn(String chineseName) {
        if (chineseName == null || chineseName.isBlank()) return "";
        String translated = config.isOnlineReady() ? translateByBaidu(chineseName) : null;
        String source = translated != null && !translated.isBlank()
            ? translated
            : Pinyin.toPinyin(chineseName, " ");
        return toCamelCase(source);
    }

    /**
     * 调百度翻译并取出第一段译文。
     *
     * @param chineseName 待翻译文本
     * @return 英文译文；任何异常均返回 null，由调用方兜底
     */
    private String translateByBaidu(String chineseName) {
        try {
            String salt = Long.toString(System.nanoTime());
            String sign = md5(config.appId() + chineseName + salt + config.secret());
            String query = "q=" + encode(chineseName)
                + "&from=auto&to=en"
                + "&appid=" + encode(config.appId())
                + "&salt=" + encode(salt)
                + "&sign=" + encode(sign);
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(BAIDU_URL))
                .timeout(Duration.ofSeconds(5))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(query, StandardCharsets.UTF_8))
                .build();
            HttpResponse<String> response = httpClient.send(
                request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() != 200) return null;
            return parseTranslatedText(response.body());
        } catch (IOException | InterruptedException error) {
            if (error instanceof InterruptedException) Thread.currentThread().interrupt();
            return null;
        } catch (RuntimeException error) {
            return null;
        }
    }

    /**
     * 从百度响应中取 trans_result[0].dst；只做必要的字符串扫描，不引入 JSON 依赖。
     * 有任何误差时返回 null，不把可疑文本写进业务编码。
     *
     * @param responseBody 百度原始 JSON 响应
     * @return 译文；解析失败返回 null
     */
    static String parseTranslatedText(String responseBody) {
        if (responseBody == null || responseBody.contains("\"error_code\"")) return null;
        int resultIndex = responseBody.indexOf("\"trans_result\"");
        if (resultIndex < 0) return null;
        int dstIndex = responseBody.indexOf("\"dst\"", resultIndex);
        if (dstIndex < 0) return null;
        int colonIndex = responseBody.indexOf(':', dstIndex + 5);
        if (colonIndex < 0) return null;
        int valueStart = responseBody.indexOf('"', colonIndex + 1);
        if (valueStart < 0) return null;
        StringBuilder value = new StringBuilder();
        boolean escaped = false;
        for (int index = valueStart + 1; index < responseBody.length(); index++) {
            char current = responseBody.charAt(index);
            if (escaped) {
                if (current == 'u' && index + 4 < responseBody.length()) {
                    try {
                        value.append((char) Integer.parseInt(responseBody.substring(index + 1, index + 5), 16));
                        index += 4;
                    } catch (NumberFormatException error) {
                        value.append(current);
                    }
                } else {
                    value.append(unescape(current));
                }
                escaped = false;
            } else if (current == '\\') {
                escaped = true;
            } else if (current == '"') {
                return value.toString();
            } else {
                value.append(current);
            }
        }
        return null;
    }

    /** 处理 JSON 字符串转义；只翻译常见转义，异常序列返回原字符。 */
    private static char unescape(char escapedChar) {
        return switch (escapedChar) {
            case 'n' -> '\n';
            case 'r' -> '\r';
            case 't' -> '\t';
            default -> escapedChar;
        };
    }

    /**
     * 把任意英文/拼音文本整理成 lowerCamelCase。
     *
     * @param source 原始英文或拼音文本
     * @return 英文驼峰；无可用字符时返回空串
     */
    static String toCamelCase(String source) {
        if (source == null) return "";
        StringBuilder result = new StringBuilder();
        boolean capitalizeNext = false;
        for (char current : source.trim().toCharArray()) {
            if (Character.isLetterOrDigit(current)) {
                result.append(capitalizeNext
                    ? Character.toUpperCase(current)
                    : Character.toLowerCase(current));
                capitalizeNext = false;
            } else {
                capitalizeNext = result.length() > 0;
            }
        }
        if (result.length() == 0) return "";
        result.setCharAt(0, Character.toLowerCase(result.charAt(0)));
        return result.toString();
    }

    /** 计算百度签名：appid + q + salt + secret 的 32 位小写 MD5。 */
    private static String md5(String text) {
        try {
            byte[] digest = MessageDigest.getInstance("MD5")
                .digest(text.getBytes(StandardCharsets.UTF_8));
            StringBuilder sign = new StringBuilder();
            for (byte item : digest) sign.append(String.format(Locale.ROOT, "%02x", item & 0xff));
            return sign.toString();
        } catch (Exception error) {
            throw new IllegalStateException("MD5 unavailable", error);
        }
    }

    /** UTF-8 URL 编码。 */
    private static String encode(String text) {
        return URLEncoder.encode(text, StandardCharsets.UTF_8);
    }
}
