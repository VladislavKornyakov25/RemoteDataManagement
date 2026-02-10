public with sharing class ManageCrossOrgDataService {

    private static final String BASE_URL = 'callout:marketing_org/services/data/v60.0/';
    private static final String SOBJECT_URL = BASE_URL + 'sobjects/';
    private static final String QUERY_URL = BASE_URL + 'query/?q=';

    //GET RECORDS
    @AuraEnabled(cacheable=true)
    public static String getRemoteRecords(String objName, List<String> fields) {        
        String soql = 'SELECT ' + String.join(fields, ',') + ' FROM ' + objName;
        return sendRequest(QUERY_URL + EncodingUtil.urlEncode(soql, 'UTF-8'), 'GET', null);
    }

    //CREATE RECORD
    @AuraEnabled
    public static String createRemoteRecord(String objName, String jsonBody) {
        return sendRequest(SOBJECT_URL + objName, 'POST', jsonBody);
    } 

    //UPDATE RECORD   
    @AuraEnabled
    public static void updateRemoteRecord(String objName, String recordId, String jsonBody) {        
        sendRequest(SOBJECT_URL + objName + '/' + recordId + '?_HttpMethod=PATCH', 'POST', jsonBody);
    }

    //DELETE RECORD
    @AuraEnabled
    public static void deleteRemoteRecord(String objName, String recordId) {
        sendRequest(SOBJECT_URL + objName + '/' + recordId, 'DELETE', null);
    }

    private static String sendRequest(String endpoint, String method, String body) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(endpoint);
        req.setMethod(method);
        
        if (body != null) {
            req.setHeader('Content-Type', 'application/json');
            req.setBody(body);
        }
        
        try {
            HttpResponse res = new Http().send(req);
            Integer statusCode = res.getStatusCode();            
            
            if (statusCode >= 200 && statusCode < 300) {
                return res.getBody();
            } else {
                throw new AuraHandledException('Remote Error [' + statusCode + ']: ' + res.getBody());
            }
        } catch (Exception e) {
            throw new AuraHandledException('Callout Exception: ' + e.getMessage());
        }
    }
}