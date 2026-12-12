package hermesx.system.dto;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.deser.std.StdScalarDeserializer;
import java.io.IOException;

/** 字典编码与组织键值只接受 JSON 字符串，避免数值或布尔值被隐式转换。 */
public final class StrictStringDeserializer extends StdScalarDeserializer<String> {
    public StrictStringDeserializer() { super(String.class); }

    @Override public String deserialize(JsonParser parser, DeserializationContext context) throws IOException {
        if (!parser.hasToken(JsonToken.VALUE_STRING)) {
            return context.reportInputMismatch(String.class, "Expected a JSON string");
        }
        return parser.getText();
    }
}
