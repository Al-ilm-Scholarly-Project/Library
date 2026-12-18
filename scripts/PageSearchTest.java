package org.alilm.library;
import java.nio.file.*;
import java.util.*;
import java.util.regex.*;

class PageSearchTest {
  static List<Integer> hits(String slug,String q)throws Exception{
    String data=new String(Files.readAllBytes(Paths.get("books/search/"+slug+".json")),"UTF-8");
    Matcher m=Pattern.compile("\"([A-Za-z0-9+/=]{5464})\"").matcher(data);
    List<Integer> result=new ArrayList<>();int page=0;Set<Integer> slots=PageSearch.slots(q);
    while(m.find()){page++;if(PageSearch.matches(Base64.getDecoder().decode(m.group(1)),slots))result.add(page);}
    if(page!=("nawjawan".equals(slug)?216:126))throw new AssertionError("Index pages");
    return result;
  }
  public static void main(String[] args)throws Exception{
    if(!hits("nawjawan","تعلیم").contains(51)||!hits("maulvi-bezariyat","قرآن").contains(21)||!hits("maulvi-bezariyat","کلیسائی").contains(48)||!hits("maulvi-bezariyat","محسن خان").contains(9)||!hits("maulvi-bezariyat","مائیکروسافٹ").isEmpty())throw new AssertionError("Page search");
    try{PageSearch.slots("اب");throw new AssertionError("Short query accepted");}catch(IllegalArgumentException expected){}
    System.out.println("Native page-search algorithm passed");
  }
}
