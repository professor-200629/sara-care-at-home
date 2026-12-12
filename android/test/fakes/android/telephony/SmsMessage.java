package android.telephony;
/** A delivery report whose first byte is its status (TP-Status). */
public class SmsMessage {
    private int status;
    public static SmsMessage createFromPdu(byte[] pdu, String format) { SmsMessage m = new SmsMessage(); m.status = pdu[0] & 0xFF; return m; }
    public int getStatus() { return status; }
}
