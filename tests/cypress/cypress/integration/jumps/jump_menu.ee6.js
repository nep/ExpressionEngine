/// <reference types="Cypress" />

import JumpMenu from '../../elements/pages/jumps/JumpMenu';
const page = new JumpMenu;

context('Jump Menu', () => {

	function closeJumpMenu() {
		page.get('secondary_input').clear().type('{backspace}')
		page.get('primary_input').focus()
		page.get('primary_input').clear();
		page.get('primary_results').should('be.visible').contains("More than 10 results found, please refine your search")
		//page.get('secondary_results').should('not.be.visible')
		page.get('no_results').should('not.be.visible')

		cy.get("body").type('{esc}');
		page.get('jump_menu').should('not.be.visible')
	}

	before(function() {
        cy.task('db:seed')
    })

    beforeEach(function() {
		cy.authVisit('admin.php');

		if (Cypress.platform === 'win32') {
			cy.get("body").type('{ctrl}j', {release: false});
		} else {
			cy.get("body").type('{meta}j', {release: false});
		}

        page.get('jump_menu').should('be.visible')
	})

	afterEach(function() {

    })

	it('keeps the existing Consents shortcut as the first match', function() {
		page.get('primary_input').type('con');
		page.get('primary_results').find('.jump-menu__link--active').should('contain.text', 'Consents');
		page.get('primary_input').type('{enter}');
		cy.url().should('include', '/members/profile/consent');
	});

	it('keeps keyboard navigation working with an incomplete cached command', function() {
		cy.window().then(win => {
			win.EE.cp.JumpMenuCommands[1].unavailableCommand = { command_title: 'View Members' };
		});

		page.get('primary_input').type('switch theme{downarrow}{enter}');
		page.get('secondary_results').should('be.visible').contains('light');
	});

	it('highlights the applied theme when switching and after reload', function() {
		page.get('primary_input').type('switch theme{enter}');
		page.get('secondary_results').find('.jump-menu__link--active').should('contain.text', 'light');

		['dark', 'slate', 'light', 'contrast'].forEach(theme => {
			page.get('secondary_results').contains('.jump-menu__link', new RegExp('^\\s*' + theme + '\\s*$')).click();
			cy.get('body').should('have.attr', 'data-theme', theme);
			page.get('secondary_results').find('.jump-menu__link--active').should('have.length', 1).and('contain.text', theme);
		});

		cy.reload();
		cy.get('body').should('have.attr', 'data-theme', 'contrast');
		page.get('primary_input').type('switch theme{enter}');
		page.get('secondary_results').find('.jump-menu__link--active').should('contain.text', 'contrast');

		page.get('secondary_input').type('{uparrow}{enter}');
		cy.get('body').should('have.attr', 'data-theme', 'slate');
		page.get('secondary_results').find('.jump-menu__link--active').should('contain.text', 'slate');
	});

	it('switches to auto and resolves it from the OS color scheme', function() {
		cy.window().then(win => {
			win.localStorage.removeItem('theme');
			cy.stub(win, 'matchMedia').callsFake(query => ({ matches: query === '(prefers-color-scheme: dark)' }));
		});

		page.get('primary_input').type('switch theme{enter}');
		page.get('secondary_results').contains('.jump-menu__link', new RegExp('^\\s*auto\\s*$')).click();
		cy.get('body').should('have.attr', 'data-theme-auto', '1');
		cy.get('body').should('have.attr', 'data-theme', 'dark');
		cy.window().its('localStorage').invoke('getItem', 'theme').should('eq', 'auto');
		page.get('secondary_results').find('.jump-menu__link--active').should('have.length', 1).and('contain.text', 'auto');
	});

	it('cycles the account menu theme toggle light -> dark -> auto -> light', function() {
		cy.window().then(win => win.localStorage.removeItem('theme'));
		cy.reload();

		cy.window().then(win => {
			cy.stub(win, 'matchMedia').callsFake(query => ({ matches: query === '(prefers-color-scheme: dark)' }));
		});

		// Open the account menu only if it is closed, then click the theme toggle
		const toggle = () => {
			cy.get('.account-menu').then($menu => {
				if (!$menu.is(':visible')) {
					cy.get('.main-header__account-icon').click();
				}
			});
			cy.get('.js-dark-theme-toggle').click();
		};

		toggle();
		cy.get('body').should('have.attr', 'data-theme', 'dark');
		cy.get('body').should('not.have.attr', 'data-theme-auto');

		// The toggle ignores clicks for 1s while the theme transitions
		cy.wait(1100);
		toggle();
		cy.get('body').should('have.attr', 'data-theme-auto', '1');
		cy.get('body').should('have.attr', 'data-theme', 'dark');
		cy.window().its('localStorage').invoke('getItem', 'theme').should('eq', 'auto');

		cy.wait(1100);
		toggle();
		cy.get('body').should('have.attr', 'data-theme', 'light');
		cy.get('body').should('not.have.attr', 'data-theme-auto');
		cy.window().its('localStorage').invoke('getItem', 'theme').should('eq', 'light');
	});

	describe('entry edit jumps', function() {
		beforeEach(function() {
			page.get('primary_input').type('entr');
			page.get('primary_results').should('be.visible')
			//page.get('secondary_results').should('not.be.visible')
			page.get('no_results').should('not.be.visible')

			page.get('jump_menu').contains("Create Entry")
			page.get('jump_menu').contains("Edit Entry")
			page.get('jump_menu').contains("View Entries")
		})

		it('create entry', function() {
			cy.intercept("POST", "**/jumps/**").as("ajax");
			page.get('jump_menu').contains("Create Entry").click()
			cy.wait("@ajax");
			page.get('jump_menu').contains("Information Pages")
			page.get('jump_menu').contains("News")
			closeJumpMenu();
		})

		it('edit entry', function() {
			cy.intercept("POST", "**/jumps/**").as("ajax");
			page.get('jump_menu').contains("Edit Entry").click()
			cy.wait("@ajax");
			page.get('jump_menu').contains("Howard")
			page.get('jump_menu').contains("Chloe")
			page.get('secondary_input').type('how');
			cy.wait("@ajax");
			page.get('jump_menu').should("not.contain", "Chloe")
			page.get('jump_menu').contains("Howard")
			page.get('secondary_input').type('{enter}');

			page.get('page_sub_title').contains("Edit Entry")
			page.get('wrap').find('input[name=title]').invoke('val').should("eq", "Howard")
		})

	})


})
