package ru.kinoatlas.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Only the archive provider's own JPEG thumbnails. Never load remote HTML into the WebView. */
final class ArchivePhoto {
    static final String BASE = "https://spec.kino-teatr.ru/kinokarta/";
    private static final Pattern IMAGE = Pattern.compile(
        "<meta\\s+property=[\"']og:image[\"']\\s+content=[\"']" + Pattern.quote(BASE) +
        "(data/locations/[a-zA-Z0-9_-]{1,100}\\.jpe?g)[\"']",Pattern.CASE_INSENSITIVE);

    static String photoPath(String html) throws IOException {
        Matcher m = IMAGE.matcher(html);
        if (!m.find()) throw new IOException("No archive picture");
        return m.group(1);
    }
    static byte[] load(String id) throws IOException {
        if (!id.matches("[0-9]{1,8}")) throw new IOException("Bad ID");
        String html = new String(read("map/"+id+"/",16384,true), StandardCharsets.UTF_8);
        byte[] image = read(photoPath(html),4194304,false);
        if(image.length<3 || image[0]!=(byte)0xff || image[1]!=(byte)0xd8 || image[2]!=(byte)0xff)
            throw new IOException("Invalid JPEG");
        return image;
    }
    private static byte[] read(String suffix,int limit,boolean headerOnly) throws IOException {
        HttpURLConnection conn=(HttpURLConnection)new URL(BASE+suffix).openConnection();
        conn.setConnectTimeout(4000);
        conn.setReadTimeout(9500);
        conn.setInstanceFollowRedirects(false);
        conn.setRequestProperty("User-Agent","KinoAtlas/1.2 (Android student app)");
        try {
            if(conn.getResponseCode()!=200)throw new IOException("Unavailable source");
            try(InputStream in=conn.getInputStream()){
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                byte[] buf=new byte[8192];
                int n;
                while((n=in.read(buf))!=-1){
                    if(!headerOnly && out.size()+n>limit)throw new IOException("Large photo");
                    out.write(buf,0,n);
                    if(headerOnly && out.size()>=limit)break;
                }
                return out.toByteArray();
            }
        }finally{conn.disconnect();}
    }
}
