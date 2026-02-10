import { LightningElement, api, track } from 'lwc';
import getRemoteRecords                 from '@salesforce/apex/ManageCrossOrgDataService.getRemoteRecords';
import createRemoteRecord               from '@salesforce/apex/ManageCrossOrgDataService.createRemoteRecord';
import updateRemoteRecord               from '@salesforce/apex/ManageCrossOrgDataService.updateRemoteRecord';
import deleteRemoteRecord               from '@salesforce/apex/ManageCrossOrgDataService.deleteRemoteRecord';
import LightningConfirm                 from 'lightning/confirm';
import { ShowToastEvent }               from 'lightning/platformShowToastEvent';

const OBJECT_FIELDS = {
    Account: ['Name', 'Phone', 'Website'],
    Lead: ['FirstName', 'LastName', 'Company', 'Status'],
    Contact: ['FirstName', 'LastName', 'Email'],
    Opportunity: ['Name', 'StageName', 'CloseDate']
};

export default class ManageRecordsFromAnotherOrg extends LightningElement {
    @track data = [];
    @track filteredData = [];
    @track draftValues = [];
    @track isLoading = true;
    @track isVisible = false;
    
    @track isModalOpen = false;
    @track selectedObject = 'Lead'; 
    @track newRecordData = {};

    columns = [];
    value = ''; 
    fields = [];   

    get options() {
        return [
            { label: 'Account', value: 'Account' },
            { label: 'Contact', value: 'Contact' },
            { label: 'Lead', value: 'Lead' },
            { label: 'Opportunity', value: 'Opportunity' },            
        ];
    }

    handleChange(event) {
        this.value = event.detail.value;
        this.selectedObject = event.detail.value;
    }

    handleClick() {           
        this.loadData(this.value);       
    }

    handleRefresh() {
        console.log('refresh');        
        this.loadData(this.selectedObject);
    }
  
    connectedCallback() { 
                         
    }
    
    loadData(value) {
       
        this.isLoading = true;       
        let objectName = value;
        this.fields = [];
       
        const fieldsMap = {
            'Account': ['Id', 'Name', 'Type', 'Industry', 'Rating','Phone', 'Website', 'OwnerId'],
            'Contact': [ 'Id', 'FirstName', 'LastName', 'Title', 'Email', 'Phone', 'MobilePhone'],
            'Lead': ['Id', 'Name', 'Company', 'Title', 'Status', 'Email', 'Phone', 'LeadSource', 'Industry',],
            'Opportunity': ['Id', 'Name', 'AccountId', 'Amount', 'StageName','CloseDate', 'Probability', 'Type', 'LeadSource', 'NextStep']
        };

        this.fields = fieldsMap[objectName] || ['Id', 'Name'];
        
        this.columns = [            
            ...this.fields
                .filter(field => field.toLowerCase() !== 'id') 
                .map(field => {
                    return {
                        label: field.charAt(0).toUpperCase() + field.slice(1),
                        fieldName: field,                
                        editable: true
                    };
                }), 
            {
                type: 'button-icon',
                initialWidth: 50,
                typeAttributes: {                    
                    name: 'delete',
                    variant: 'destructive',
                    iconName: 'utility:delete',
                    iconPosition: 'left',
                    title: 'Delete this record'
                }
            }
        ];

        if  (objectName) { 
            getRemoteRecords({ 
                objName: objectName, 
                fields: this.fields
            })
            .then(result => {                
                this.isVisible = true;              
                const response = JSON.parse(result);
                this.data = response.records; 
                this.filteredData = response.records;                
                this.isLoading = false;
            })
            .catch(error => {
                this.showToast('Error', 'Fetch failed: ' + error.body.message, 'error');                
                this.isLoading = false;                
            });
        }
        
    }

    handleSearchChange(event) {
        const searchKey = event.target.value.toLowerCase();
        this.filteredData = this.data.filter(rec => 
            rec.Name.toLowerCase().includes(searchKey)
        );
    }

    async handleSave(event) {
        this.isLoading = true;
        const recordInputs = event.detail.draftValues;
        
        try {           
            const promises = recordInputs.map(input => {
                const fields = { ...input };
                delete fields.Id; 
                return updateRemoteRecord({ 
                    objName: this.objectName, 
                    recordId: input.Id, 
                    jsonBody: JSON.stringify(fields) 
                });
            });

            await Promise.all(promises);
            this.showToast('Success', 'Remote records updated', 'success');
            this.draftValues = [];
            this.loadData(); 
        } catch (error) {
            this.showToast('Error', 'Update failed: ' + error.body.message, 'error');
        } finally {
            this.isLoading = false;
        }
    }

    async handleDelete(event) { 

        const { Id } = event.detail.row;       
               
        const result = await LightningConfirm.open({
            message: 'This will permanently delete the record from the Remoted Org. Proceed?',
            variant: 'headerless',
            label: 'Confirm Deletion',
        });

        if (result) {
            this.isLoading = true;
            try {
                await deleteRemoteRecord({ 
                    objName: this.selectedObject, 
                    recordId: Id 
                });                
                this.showToast('Deleted', 'Record removed from Remoted Org', 'success');
                await this.loadData(this.selectedObject); 
            } catch (error) {
                this.showToast('Error', 'Delete failed: ' + error.body.message, 'error');
            } finally {
                this.isLoading = false;
            }
        }

    }


    get formFields() {
        return OBJECT_FIELDS[this.selectedObject] || [];
    }

    openModal() {
        this.isModalOpen = true;        
    }

    closeModal() {
        this.isModalOpen = false;
    }

    handleInputChange(event) {
        this.newRecordData[event.target.dataset.name] = event.target.value;
    }

    async handleCreateRemoteRecord(value) {
        try {
            await createRemoteRecord({ 
                objName: this.selectedObject, 
                jsonBody: JSON.stringify(this.newRecordData) 
            });
            this.showToast('Success', 'Created in Remote Org!', 'success');
            this.isModalOpen = false;
            this.loadData(this.selectedObject);
        } catch (error) {
            this.showToast('Error', error.body.message, 'error');
        }
    }

    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}