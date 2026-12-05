import { createApp } from 'vue/dist/vue.esm-bundler.js'

createApp({
    data: () => ({
        filter: '',
        contacts: [
            { id: 1, name: 'Alice', phone: '123-456-7890' },
            { id: 2, name: 'Bob', phone: '987-654-3210' },
            { id: 3, name: 'Charlie', phone: '555-555-5555' }
        ]
    }),
    methods: {
        reload() {
            this.contacts = [
                { id: 1, name: 'Alice', phone: '123-456-7890' },
                { id: 2, name: 'Bob', phone: '987-654-3210' },
                { id: 3, name: 'Charlie', phone: '555-555-5555' },  
                { id: 4, name: 'David', phone: '111-222-3333' } 
            ];
        }
    },
}).mount('#contacts')
